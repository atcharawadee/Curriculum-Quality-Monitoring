# Security Specification — Modules 2, 3 & 4 (RBAC + Master Data + Indicator & Target Management)

## 1. Data Invariants
1. **Default Deny**: Every unspecified Firestore path denies read and write.
2. **RBAC Admin-Only Writes**: Only active verified Admins can create or update Master Data (`academicYears`, `faculties`, `facultyYearRecords`, `curricula`, `curriculumYearRecords`, `instructors`, `instructorYearRecords`, `instructorAssignments`), Indicator & Target collections (`indicators`, `indicator_categories`, `indicator_units`, `indicator_targets`, `indicator_evaluation_rules`), and `users`. Executive roles are strictly Read-Only.
3. **Whole-Year Closure (Server-Side Rule Enforcement)**: Any write (`create`, `update`, or `delete`) to year-scoped collections (`facultyYearRecords`, `curriculumYearRecords`, `instructorYearRecords`, `instructorAssignments`, `indicator_targets`) MUST pass `isAcademicYearWritable(academicYearId)` by verifying `/academicYears/{academicYearId}.status in ['Open', 'Reopened']`.
4. **Reopen Reason Mandate**: A `Closed` academic year cannot be edited directly; the ONLY permitted update is changing `status` to `'Reopened'` with a non-empty `reopenReason` (`size() >= 3`), `reopenedAt == request.time`, and `reopenedBy == request.auth.uid`.
5. **Independent 3-Level Target Integrity**:
   - `indicator_targets` enforces deterministic `targetId` per `(academicYearId, level, facultyId, curriculumId, indicatorId)` to block duplicate targets at the database layer.
   - `UNIVERSITY` targets must have `facultyId == null && curriculumId == null`.
   - `FACULTY` targets must reference an active `facultyYearRecords/{facultyId}_{academicYearId}` and `curriculumId == null`.
   - `CURRICULUM` targets must reference an active `curriculumYearRecords/{curriculumId}_{academicYearId}` whose `facultyId` matches `incoming().facultyId`.
   - Every new target must reference an `active` indicator whose `applicableLevels` includes `incoming().level`.
6. **Immutable Change & Audit Logs**: `auditLogs` and `indicator_change_logs` are append-only (`allow update, delete: if false;`), readable only by active Admins.
7. **Scoped Read Access**: Executives may read Indicators/Categories/Units/Rules when active and verified; `indicator_targets` reads are strictly scoped by role (`UNIVERSITY` targets for Admin/University Executive only; `FACULTY` targets for assigned Faculty Executive+; `CURRICULUM` targets for assigned Curriculum Executive+).

## 2. Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Executive attempts `CREATE` on `/indicators/IND_1` or `/indicator_targets/TGT_2569_UNIVERSITY_IND_1`.
2. Admin attempts `CREATE` on `/indicator_targets/TGT_2568_UNIVERSITY_IND_1` when `/academicYears/2568` is `Closed`.
3. Admin attempts `DELETE` on `/indicator_targets/TGT_2568_UNIVERSITY_IND_1` when `/academicYears/2568` is `Closed`.
4. Admin attempts `CREATE` on `/indicator_targets/random_id_bypass` bypassing deterministic duplicate-prevention `targetId`.
5. Admin attempts `CREATE` on `/indicator_targets/...` for a `CURRICULUM` target whose indicator only allows `['UNIVERSITY']`.
6. Admin attempts `CREATE` on `/indicator_targets/...` for an `inactive` indicator or mismatched `facultyId`/`curriculumId`.
7. Faculty Executive (`FAC-SCI`) attempts `GET` on `/indicator_targets/TGT_2569_UNIVERSITY_IND_1` or `/indicator_targets/TGT_2569_FACULTY_FAC-ENG_IND_1`.
8. Curriculum Executive (`SCI-DS-01`) attempts `GET` on `/indicator_targets/TGT_2569_CURRICULUM_FAC-BUS_BUS-FIN-01_IND_1`.
9. Admin attempts `DELETE` on `/indicators/IND_1` or `/indicator_change_logs/log-001`.
10. Admin attempts `UPDATE` on `/indicators/IND_1` with empty `applicableLevels: []`.

## 3. Module 5 Data Invariants (Performance Recording & Excel Import)
1. **Whole-Year Closure Lock**: `performance_records`, `performance_import_batches`, and `performance_reporting_periods` block `create` and `update` whenever `/academicYears/{academicYearId}.status == 'Closed'`.
2. **Deterministic Duplicate Guard**: `performance_records/{recordId}` enforces deterministic `recordId` (`PERF_{year}_{level}_..._{period}`) so duplicate Actual entries for the same scope & period are rejected at the database layer.
3. **Same-Level Organization & Indicator Integrity**: `create` on `performance_records` verifies indicator existence, `status == 'active'`, `level in applicableLevels`, and active Module 3 `facultyYearRecords` / `curriculumYearRecords` matching `facultyId`/`curriculumId`.
4. **Action-Based Workflow & Return Reason**: `performance_records` updates are strictly partitioned into named workflow actions (Edit Draft/Returned, Submit for Review, Approve Submitted, Return with mandatory `returnedReason.size() >= 3`). Records in `Submitted` state cannot have `actualValue` edited until explicitly Returned.
5. **Immutable Audit & Import Trails**: `performance_change_logs` and `performance_import_rows` forbid `update` and `delete`. `performance_records` and `performance_import_batches` forbid `delete`.
6. **Scoped Executive Reads**: Executives can read `performance_records` strictly within their assigned RBAC scope (`canReadIndicatorTarget`). Import batches, rows, templates, and change logs are restricted to active Admins.

## 4. Module 5 Adversarial Payloads (Must Return PERMISSION_DENIED)
11. Executive attempts `CREATE` or `UPDATE` on `/performance_records/PERF_2569_UNIVERSITY_IND_1_ANNUAL`.
12. Admin attempts `CREATE` on `/performance_records/PERF_2568_UNIVERSITY_IND_1_ANNUAL` when year `2568` is `Closed`.
13. Admin attempts `CREATE` on `/performance_import_batches/BATCH_1` for a `Closed` academic year `2568`.
14. Admin attempts `CREATE` on `/performance_records/random_bypass` bypassing deterministic `recordId`.
15. Admin attempts `UPDATE` on `/performance_records/...` to mutate `actualValue` while `recordStatus == 'Submitted'`.
16. Admin attempts `UPDATE` on `/performance_records/...` setting `recordStatus: 'Returned'` with empty `returnedReason: ''`.
17. Admin attempts `DELETE` on `/performance_records/...`, `/performance_change_logs/...`, or `/performance_import_rows/...`.
18. Faculty Executive (`FAC-SCI`) attempts `GET` on `/performance_records/PERF_2569_FACULTY_FAC-ENG_IND_1_ANNUAL`.

## 5. Module 6 Data Invariants (Evidence & Document Management)
1. **No Binary Files in Firestore & Immutable Version Binaries**: Binary files live exclusively in authenticated file storage (`storage/evidence/{year}/{level}/{evidenceId}/{versionId}.{ext}`), never in Firestore. Both Firestore `evidence_versions` and disk files forbid deletion and overwrite.
2. **Owner Level Immutability & Cross-Level Safety**: Once created, `evidence_documents` locks `academicYearId`, `level`, `facultyId`, `curriculumId`, and `createdBy` forever — linking a University document cross-level to a Faculty/Curriculum never mutates the document's original owner level.
3. **Closed Year Lock**: Creating/updating `evidence_documents`, `evidence_versions`, `evidence_indicator_links`, and `evidence_performance_links` requires `isAcademicYearWritable(academicYearId)`.
4. **Scoped Read & Synchronized File Download Security**: `evidence_documents`, `evidence_versions`, `evidence_indicator_links`, `evidence_performance_links`, and `evidence_reviews` enforce RBAC scope via `canReadIndicatorTarget`. The Express `/api/evidence/file/:evidenceId/:versionId` endpoint re-verifies the Firebase ID token and reads both documents from Firestore using the caller's Bearer token, guaranteeing HTTP 403 whenever `firestore.rules` denies access.
5. **Action-Based Verification Workflow**: `evidence_documents` updates are strictly partitioned into Edit Metadata, Update Current Version, Submit, Verify, Return (mandatory `returnReason.size() >= 3`), and Archive/Deactivate/Reactivate.
6. **Soft-Unlink & Soft-Deactivate Only**: Hard `delete` is forbidden on all 9 Module 6 collections; unlinking sets `status: 'unlinked'` without deleting the original evidence document or version binary.

## 6. Module 6 Adversarial Payloads (Must Return PERMISSION_DENIED / HTTP 403)
19. Executive attempts `CREATE` on `/evidence_documents/EVD_1` or `POST /api/evidence/upload`.
20. Faculty Executive (`FAC-SCI`) attempts `GET` on `/evidence_documents/EVD_FAC_ENG` or `GET /api/evidence/file/EVD_FAC_ENG/VER_1`.
21. Admin attempts `DELETE` on `/evidence_documents/EVD_1`, `/evidence_versions/VER_1`, `/evidence_reviews/REV_1`, or `/evidence_change_logs/ELOG_1`.
22. Admin attempts `UPDATE` on `/evidence_documents/EVD_1` changing `level` from `UNIVERSITY` to `FACULTY`.
23. Admin attempts `UPDATE` on `/evidence_documents/EVD_1` setting `status: 'Returned'` with empty `returnReason: ''`.
24. Admin attempts `UPDATE` on `/evidence_versions/VER_1` modifying `storagePath`, `checksum`, or `fileName`.
25. Admin attempts `POST /api/evidence/upload` with an executable `.exe` / `.sh` / `.html` or disguised PE binary named `report.pdf`.

## 7. Module 7 Data Invariants (Dashboard & Publication Analytics)
1. **Dynamic Publication Categories**: `publication_categories` is editable by active Admins only, supports soft deactivation (`status: 'inactive'`), and forbids hard delete so historical publications remain intact.
2. **Deduplicated Publication Records & Scoped Reads**: `academic_publications` enforces `facultyIds` (`1..10` items) and `curriculumIds` (`0..10` items) bounded arrays, stores a `canonicalKey` fingerprint to prevent duplicate entry, locks writes during `Closed` academic years via `isAcademicYearWritable`, and enforces strict RBAC reads via `canReadPublication(existing())`.
3. **Read-Only Analytics Integrity**: Dashboards never mutate Module 1–6 source records directly, never auto-aggregate cross-level actuals, never share Targets across levels/curricula, and never fabricate overall quality scores.

## 8. Module 7 Adversarial Payloads (Must Return PERMISSION_DENIED)
26. Executive attempts `CREATE` on `/publication_categories/PCAT_1` or `/academic_publications/PUB_1`.
27. Faculty Executive (`FAC-SCI`) attempts `GET` on `/academic_publications/PUB_ENG_ONLY` whose `facultyIds` is `['FAC-ENG']`.
28. Curriculum Executive (`SCI-DS-01`) attempts `GET` on `/academic_publications/PUB_OTHER_CUR` whose `curriculumIds` is `['ENG-CE-01']`.
29. Admin attempts `CREATE` on `/academic_publications/PUB_CLOSED` for a `Closed` academic year `2568`.
30. Admin attempts `DELETE` on `/publication_categories/PCAT_1` or `/academic_publications/PUB_1`.

## 9. Module 8 Data Invariants (Reports & System Administration)
1. **System Settings & Role Permissions (Admin Write, Authenticated Read)**: `systemSettings/{settingId}` and `rolePermissions/{roleId}` are readable by active authenticated users (so Report Center headers/footers and RBAC descriptors stay consistent) but writable strictly by active Admins (`isAdmin()`). Hard deletion is forbidden.
2. **Scoped Immutable Report Export History**: `reportExportHistory/{exportId}` allows active authenticated users to record only their own exports (`generatedByUid == request.auth.uid && generatedAt == request.time`). Admins can inspect all export history; non-admin executives can read only their own export entries. Updates and deletes are strictly forbidden.
3. **Immutable Backup & Restore Audit Trail**: `backupHistory/{backupId}` is strictly Admin-only for `get`, `list`, and `create`, and forbids `update` and `delete`. Backup snapshots and `/api/admin/health` + `/api/admin/storage-inventory` endpoints verify Firebase RS256 Bearer tokens and Admin status server-side without exposing secrets or environment variables.
4. **Unified Immutable Audit Trail**: `auditLogs` extends allowed action codes for Module 8 (`SETTINGS_UPDATED`, `ROLE_PERMISSION_UPDATED`, `BACKUP_CREATED`, `RESTORE_EXECUTED`, `REPORT_EXPORTED`, `INTEGRITY_CHECK_RUN`, `USER_ROLE_ASSIGNED`). Active non-admin users may append solely `REPORT_EXPORTED` events for their own `actorUid`; all administrative audit events remain Admin-only, and all logs remain strictly immutable (`update, delete: false`).

## 10. Module 8 Adversarial Payloads (Must Return PERMISSION_DENIED / HTTP 403)
31. Executive attempts `UPDATE` on `/systemSettings/default` or `/rolePermissions/facultyExecutive`.
32. Faculty Executive attempts `GET` on `/reportExportHistory/EXP_OTHER_USER` belonging to another UID.
33. Executive attempts `CREATE` on `/reportExportHistory/EXP_SPOOF` with `generatedByUid` != `request.auth.uid`.
34. Executive attempts `GET` or `CREATE` on `/backupHistory/BKP_001` or `GET /api/admin/health`.
35. Executive attempts `CREATE` on `/auditLogs/LOG_FORGED` with `action: 'SETTINGS_UPDATED'`.
36. Admin attempts `UPDATE` or `DELETE` on `/reportExportHistory/EXP_001` or `/backupHistory/BKP_001`.

