# PROJECT_BLUEPRINT.md

# Curriculum Quality Monitoring System

**Document status:** Draft for review\
**Version:** 1.0\
**Date:** 15 December 2026\
**Development platform:** Google AI Studio Build Mode\
**Application stack:** React + TypeScript, Firebase Authentication,
Cloud Firestore, Firebase Hosting\
**Initial Firebase plan:** Spark (free) plan, subject to current quota
and service-limit verification\
**Security level:** Level 2 --- Team / Internal Organization

------------------------------------------------------------------------

## 1. Project Goal

Develop an internal web application for monitoring and analyzing
curriculum quality across university, faculty, and curriculum levels.

The application consolidates information imported by administrators from
Excel/CSV files and, where available, data exported from the
university's instructor registration system.

Authorized executives should be able to:

-   Review quality information at university, faculty, and curriculum
    levels.
-   View curriculum profiles and quality indicators.
-   Compare 2--5 curricula within the same faculty or across faculties.
-   Review historical information across academic years.
-   Compare actual performance against the target defined for the same
    organizational level.
-   Identify missing, incomplete, or questionable data.
-   Review the source and last-updated date of displayed information.

The application is a data-driven dashboard. All dashboard levels should
use a consistent central data model and apply filters and access
permissions appropriate to the signed-in user.

## 2. Users, Roles, and Security

### 2.1 Security level

**Level 2 --- Team / Internal Organization**

-   Google Sign-In through Firebase Authentication.
-   Only users explicitly added to the authorized-user allowlist may
    access the application.
-   Users have a role and an assigned data scope.
-   Access control must be enforced by Firestore Security Rules, not
    only by hiding UI menus.
-   Do not place secret keys, credentials, or privileged tokens in
    frontend code or Firestore.
-   Firebase web configuration may be present in the frontend; it is not
    a secret.
-   Admin user-management operations must be protected against
    unauthorized self-escalation.

### 2.2 Roles

  -----------------------------------------------------------------------
  Role                    Data scope              Main capabilities
  ----------------------- ----------------------- -----------------------
  University Executive    All faculties and       View university-wide
                          curricula               dashboards, faculty and
                                                  curriculum information,
                                                  comparisons, and
                                                  reports

  Faculty Executive       Assigned faculty or     View assigned faculty
                          faculties               information and
                                                  curricula within the
                                                  assigned scope

  Curriculum Executive    Assigned curriculum or  View assigned
                          curricula               curriculum profile,
                                                  indicators, trends, and
                                                  permitted comparisons

  Admin                   System administration   Manage users, academic
                          scope                   years, faculties,
                                                  curricula, indicators,
                                                  targets, imports, and
                                                  system data
  -----------------------------------------------------------------------

The exact write permissions for non-Admin roles are not yet specified.
Until confirmed, executive roles should be read-only.

### 2.3 User scope

A user record should support:

-   Firebase Auth UID
-   Email
-   Display name
-   Role
-   Assigned faculty IDs, where relevant
-   Assigned curriculum IDs, where relevant
-   Active / inactive status
-   Created and updated timestamps

The application must deny access by default when the user is not
allowlisted, inactive, or has no valid role/scope.

## 3. Academic Year Management

-   Academic years use Buddhist Era (B.E.) values, for example 2569.
-   Store and query academic-year values consistently as numeric B.E.
    years.
-   Historical academic years remain separately accessible.
-   Changes to one academic year must not silently modify another year.
-   Admin controls the academic-year lifecycle.
-   Academic-year closure applies to the **whole academic year**, across
    all faculties and curricula.
-   The lifecycle includes:
    -   `open`: permitted data entry/import according to role
        permissions.
    -   `closed`: normal edits and imports are blocked across the entire
        academic year.
    -   `reopened`: Admin has explicitly reopened the year; the reason
        and action history must be recorded.
-   Reopening is an Admin action and must create an audit record.
-   The system should show who closed/reopened the year and when.
-   A closed year remains viewable by authorized users.

## 4. Faculty and Curriculum Master Data

-   Maintain faculties and curricula as master records.
-   Use stable IDs/codes rather than names as the primary identifiers.
-   Support curriculum records and their faculty relationship over time.
-   Support adding, editing, and deactivating master records without
    deleting historical year-specific records.
-   The same curriculum should be traceable across academic years even
    if its display name changes.
-   Import files should identify curricula using a stable curriculum
    code wherever possible.

## 5. Core Curriculum Information

The curriculum profile should support, at minimum:

-   Number of instructors
-   Number of students
-   Number of instructor publications/works, with category breakdown
    where data is available
-   Number of instructors with doctoral degrees
-   Number of instructors holding academic positions

These are data categories, not assumptions about the exact source
columns. Excel templates and field mappings must be agreed before
production imports.

Instructor identity should use a stable instructor code where available.
Whether one instructor may be associated with multiple curricula in the
same academic year remains **OPEN --- Discovery decision required**. The
data model should avoid assumptions that make this relationship
impossible to represent.

## 6. Dynamic Quality Indicator Management

Admin can create and manage indicators; the system must not be limited
to a hard-coded list.

Each indicator definition should support:

-   Indicator code
-   Indicator name and description
-   Category
-   Data type: Count, Percentage, Score, Quality Level, or Text
-   Unit of measurement
-   Applicable organizational level(s): University, Faculty, Curriculum
-   Data source
-   Input method
-   Calculation method or evaluation rule
-   Direction/condition for target comparison, where applicable
-   Active/inactive status
-   Effective academic year or version, where required

Indicator definitions should be separated from yearly results. Changes
to an indicator definition must not silently rewrite previously stored
results.

The exact rule for assigning an indicator to University, Faculty, and/or
Curriculum levels remains **OPEN --- Discovery decision required**. The
proposed design is to let Admin configure applicable levels per
indicator.

## 7. Target Management

Targets are independent at three levels:

1.  University
2.  Faculty
3.  Curriculum

Rules:

-   Admin can define targets separately for each level.
-   A target is associated with an academic year, indicator, and
    applicable entity.
-   Targets do not inherit automatically from another level.
-   If no target exists for a level, show "No target defined"; do not
    substitute a target from another level.
-   Actual-versus-target calculations must use a target belonging to the
    same level, indicator, and academic year.
-   Preserve historical target values when targets change in a later
    year.
-   The system should support indicator-specific comparison rules; one
    universal formula must not be imposed on all data types.
-   Do not calculate a single overall curriculum quality score or rank
    curricula from raw counts alone.

## 8. Data Import Center

### 8.1 Supported import patterns

Support both:

**A. Single workbook** - One Excel workbook containing multiple
worksheets, each mapped to a data category.

**B. Multiple files** - Separate Excel/CSV files for categories such as
instructors, students, publications, and indicator results. - Allow a
set of related files to be imported for one academic year.

The exact worksheet names, column names, and templates will be confirmed
with sample source files before production import implementation.

### 8.2 Import workflow

1.  Select academic year.
2.  Select import pattern and data category/workbook.
3.  Upload file(s).
4.  Map source columns to system fields.
5.  Validate file type, required columns, data types, codes, and
    relationships.
6.  Show preview before writing data.
7.  Identify duplicates, invalid rows, missing values, and unmatched
    faculty/curriculum/instructor codes.
8.  Let Admin review errors and download an error report.
9.  Confirm import mode and write operation.
10. Save import job metadata and results.

### 8.3 Import safety

-   Do not write uploaded data to production collections before
    validation and explicit confirmation.
-   Define import behavior explicitly: append, update existing, or
    replace a defined dataset. Never silently replace records.
-   Use stable source identifiers and/or a documented deduplication key.
-   Record the file name, data category, academic year, importing user,
    timestamp, row counts, success/failure counts, and import status.
-   Where feasible, support rollback of a specific import job without
    affecting unrelated imports.
-   Do not store large files as Base64 in Firestore.
-   Process Excel/CSV in the browser for the initial version; store
    validated structured records and import metadata in Firestore.
-   Verify Firestore batch/write limits and chunk large imports safely.

## 9. Data Quality and Provenance

The UI must distinguish at least:

-   `0`: data was checked and the actual value is zero.
-   `missing`: no value has been supplied.
-   `pending`: awaiting review or confirmation.
-   `not_applicable`: the indicator does not apply to this entity/year.
-   `available`: valid data is available.

Do not automatically convert missing values to zero.

For displayed information, show where the data came from and when it was
last updated. Import and manual changes should be traceable to the
relevant source/import job where possible.

A Data Quality view should identify missing, invalid, duplicated, or
inconsistent information.

## 10. Actual Calculation and Aggregation

**OPEN --- Discovery decision required.**

The method for deriving University and Faculty actual values has not yet
been selected.

Options under consideration:

-   Derive values from curriculum-level records.
-   Import separately prepared values for each organizational level.
-   Hybrid: configure the source/calculation method per indicator.

The implementation must not assume that summing curriculum values is
always valid. For example, the same instructor may be associated with
more than one curriculum, and percentages must generally be calculated
from their underlying numerator and denominator rather than by taking a
simple average of curriculum percentages.

Until this decision is confirmed: - Design data structures to store
actual values at each organizational level. - Keep source values and
derived values distinguishable. - Do not implement unapproved automatic
aggregation formulas. - Do not present an aggregate as verified if its
calculation method is not defined.

## 11. Dashboard and Main Screens

### 11.1 University Overview

-   University-level summary
-   Number of faculties and curricula
-   Key core information
-   Indicator status and actual-versus-target
-   Historical trends
-   Filters for academic year and other applicable dimensions

### 11.2 Faculty Overview

-   Faculty summary
-   Curricula within the faculty
-   Faculty-level indicators and targets
-   Curriculum comparison within the faculty
-   Historical trends

### 11.3 Curriculum Quality Profile

Suggested tabs: 1. Overview 2. Faculty & Students 3. Quality Indicators
4. Performance Trend 5. Data Sources

### 11.4 Curriculum Comparison

-   Compare 2--5 curricula
-   Compare within or across faculties
-   Compare the same indicator across curricula
-   Compare academic years
-   Show actual and target side by side
-   Provide charts and an accessible data table

### 11.5 Shared dashboard behavior

-   Academic-year filter
-   Faculty and curriculum filters where relevant
-   Display data update date and source
-   Clearly distinguish no data, zero, pending, and not applicable
-   Respect the signed-in user's data scope
-   Do not show unsupported rankings or an overall quality score

## 12. UI/UX Direction

Use the uploaded PlushPlan dashboard image as a **layout and visual
inspiration**, not as a literal visual copy.

Design direction: **Professional Academic Dashboard with a soft,
friendly visual character**.

-   Clean, modern, minimalist layout.
-   Soft blue and green as primary visual accents, with restrained
    pastel highlights.
-   White or very light backgrounds for readability.
-   Left sidebar navigation inspired by the reference image.
-   Clear page header and compact filter controls.
-   Summary cards only where they provide useful at-a-glance
    information.
-   Clear charts, progress indicators, and readable data tables.
-   Use restrained rounded corners and subtle shadows.
-   Avoid excessive decorative clouds, fabric textures, flowers, or
    ornamental elements that compete with data.
-   Prioritize legibility, information hierarchy, and executive use.
-   Thai UI should use a readable Thai font such as Sarabun or Noto Sans
    Thai.
-   Display academic years in B.E. (พ.ศ.) consistently.
-   Responsive behavior for desktop, tablet, and mobile.

## 13. Technology and Cost Constraints

-   Build environment: Google AI Studio Build Mode.
-   Frontend: React + TypeScript.
-   Authentication: Firebase Authentication (Google Sign-In).
-   Database: Cloud Firestore.
-   Hosting: Firebase Hosting.
-   Initial cost assumption: Firebase Spark plan.
-   Do not add Cloud Functions, Cloud Run, Cloud Storage, or other
    billing-required services unless the user explicitly approves.
-   Verify current Firebase Spark quotas and limitations before
    production deployment.
-   Confirm the Firestore database location before creating the
    database; the location cannot be changed later.
-   If an integration requires a server-side secret or privileged API
    call, consider Google Apps Script Web App only after the use case is
    confirmed. Store secrets in Script Properties, never in frontend
    code or Firestore.
-   Do not expose Gemini API keys in browser code.

## 14. Proposed Firestore Collections

Initial logical collection plan (final schema and security rules must be
reviewed before implementation):

  -----------------------------------------------------------------------
  Collection                          Purpose
  ----------------------------------- -----------------------------------
  `users`                             User profile, role, scope, active
                                      status

  `faculties`                         Faculty master data

  `curricula`                         Curriculum master data and stable
                                      codes

  `academicYears`                     Academic-year records and lifecycle
                                      status

  `curriculumYearProfiles`            Curriculum-specific information by
                                      academic year

  `instructors`                       Instructor identity/master records

  `instructorYearAssignments`         Instructor-to-curriculum
                                      relationships by academic year

  `studentYearStats`                  Student statistics by academic year
                                      and scope

  `publicationYearStats`              Publication/work statistics by
                                      academic year and scope

  `indicators`                        Dynamic indicator definitions

  `indicatorTargets`                  Independent targets by year,
                                      indicator, and level/entity

  `indicatorResults`                  Actual values and status by year,
                                      indicator, and level/entity

  `importJobs`                        Import job metadata and outcome

  `importMappings`                    Saved source-column mappings

  `dataSourceLogs`                    Data provenance and update
                                      information

  `auditLogs`                         Important administrative changes

  `academicYearLocks`                 Whole-year close/reopen events, if
                                      not represented directly in
                                      `academicYears`
  -----------------------------------------------------------------------

Use stable document IDs and explicit relationship fields. Avoid deep
nesting, full-collection reads, oversized documents, and unnecessary
realtime listeners. This collection list is a proposed logical model,
not yet a frozen physical schema.

## 15. Decisions Log

### Confirmed decisions

  -----------------------------------------------------------------------
  ID                                  Decision
  ----------------------------------- -----------------------------------
  D-01                                Security Level 2 --- internal
                                      organization

  D-02                                Google Sign-In through Firebase
                                      Authentication

  D-03                                Authorized-user allowlist managed
                                      by Admin

  D-04                                Four roles: University Executive,
                                      Faculty Executive, Curriculum
                                      Executive, Admin

  D-05                                Academic years use B.E.

  D-06                                Instructor registration data is
                                      initially supplied through
                                      Excel/CSV

  D-07                                Import supports both a multi-sheet
                                      workbook and multiple separate
                                      files

  D-08                                Targets are independent at
                                      University, Faculty, and Curriculum
                                      levels

  D-09                                No automatic target inheritance

  D-10                                Admin closes/reopens the whole
                                      academic year

  D-11                                Show Actual and Target separately;
                                      no universal formula

  D-12                                No overall quality score or ranking
                                      based only on raw counts

  D-13                                Compare 2--5 curricula

  D-14                                Initial stack: AI Studio Build
                                      Mode, React, TypeScript, Firebase

  D-15                                Start with Spark plan; no
                                      billing-required services without
                                      approval

  D-16                                UI takes layout inspiration from
                                      the uploaded dashboard image,
                                      adapted for professional academic
                                      use
  -----------------------------------------------------------------------

### Open decisions --- must be resolved before the relevant module is implemented

  -----------------------------------------------------------------------
  ID                                  Open decision
  ----------------------------------- -----------------------------------
  O-01                                How University and Faculty actual
                                      values are derived: curriculum
                                      aggregation, separately imported
                                      values, or hybrid by indicator

  O-02                                Whether Admin configures applicable
                                      levels for each indicator
                                      (proposed)

  O-03                                Whether one instructor can be
                                      assigned to multiple curricula in
                                      the same academic year (data model
                                      should support this possibility
                                      until decided)

  O-04                                Exact executive-role write
                                      permissions; read-only is the
                                      initial assumption

  O-05                                Firestore database location

  O-06                                Actual source workbook samples,
                                      worksheet names, column
                                      definitions, and deduplication keys

  O-07                                Whether PDF/Excel report generation
                                      is entirely client-side or needs an
                                      approved server-side process
  -----------------------------------------------------------------------

Do not silently resolve open decisions. Ask the user or record an
explicit approved assumption before implementing affected behavior.

## 16. Development Roadmap --- 8 Modules

### Module 1 --- Foundation & UI Design

-   Create the existing-project foundation in React + TypeScript.
-   Establish app layout, navigation, page routing, design tokens, and
    responsive behavior.
-   Build the four main executive screen shells with clearly labeled
    sample/demo data only.
-   Implement shared filter UI and common reusable components.
-   Do not connect real data or implement authentication in this module.

### Module 2 --- Authentication & RBAC

-   Firebase Google Sign-In.
-   Allowlist and user profile.
-   Four roles and data scopes.
-   Route/UI guards.
-   Firestore Security Rules enforcing authorization.
-   Test unauthorized, inactive, and out-of-scope users.

### Module 3 --- Master Data Management

-   Academic years and whole-year open/closed/reopened lifecycle.
-   Faculties and curricula.
-   Instructor master records and year-specific assignments.
-   Student and curriculum year profiles.
-   Prevent accidental cross-year changes.

### Module 4 --- Indicator & Target Management

-   Dynamic indicator definitions.
-   Data types, units, categories, applicable levels, and evaluation
    rules.
-   Independent targets at University, Faculty, and Curriculum levels.
-   Year-specific results and target history.
-   Implement only approved calculation rules.

### Module 5 --- Data Import Center

-   Excel/CSV upload.
-   Single workbook with multiple sheets and multiple-file import.
-   Column mapping, validation, preview, duplicate checks, error report.
-   Explicit append/update/replace behavior.
-   Import history, provenance, and safe rollback strategy.

### Module 6 --- Executive Dashboard

-   University Overview.
-   Faculty Overview.
-   Curriculum Quality Profile.
-   Actual-versus-target display.
-   Data completeness and source/update metadata.
-   Historical trend views.

### Module 7 --- Comparison & Reports

-   Compare 2--5 curricula.
-   Cross-faculty and same-faculty comparisons.
-   Academic-year comparisons.
-   Charts and detailed tables.
-   Approved PDF/Excel export approach.

### Module 8 --- Audit, Final QA & Optimization

-   Audit log review.
-   End-to-end workflow tests.
-   Security and Firestore Rules audit.
-   Data validation and edge cases.
-   Responsive and accessibility checks.
-   Performance and regression checks.
-   No new features during final QA unless separately approved.

## 17. Module Delivery and Verification Rules

-   Develop one module at a time.
-   Before each module, create an AI Studio checkpoint or sync to
    GitHub.
-   Each prompt for an existing app must begin with: **"Modify the
    existing project. Do not create a new project."**
-   Preserve working features and existing names, routes, collections,
    fields, and components.
-   Do not rewrite unrelated code.
-   Do not use placeholder-only controls that appear functional but do
    nothing.
-   After each module, the user tests the application.
-   A module is not Verified until the user reports successful test
    results.
-   Use status labels: Designed, Implemented, Tested, Verified.
-   After each verified module, update `PROJECT_STATUS.md`.
-   When an error occurs, use: Problem → Evidence → Likely Cause →
    Impact → Minimum Fix → Regression Risk → Repair Prompt.

## 18. Definition of Done for Version 1

Version 1 is ready for acceptance testing when:

-   Authorized users can sign in and see only their permitted data
    scope.
-   Admin can manage academic years, faculties, curricula, indicators,
    and targets.
-   Whole-year closure blocks normal data modifications for that year.
-   Admin can import supported Excel/CSV formats after validation and
    preview.
-   Imported data can be traced to its import job and source.
-   Missing data is not confused with zero.
-   Dashboards show data at the authorized University, Faculty, or
    Curriculum level.
-   Actual and Target are displayed separately and compared only at
    matching levels.
-   Historical years remain separate and queryable.
-   Users can compare 2--5 curricula using approved metrics.
-   No unapproved aggregation formula, overall score, or ranking is
    displayed.
-   Firestore Security Rules enforce Level 2 access.
-   The app is responsive and key workflows have been tested by the
    user.

------------------------------------------------------------------------

# Appendix A --- Google AI Studio Prompt: Module 1

## Foundation & UI Design

**Where to use:** Google AI Studio → Build → New App

**Important:** This is Module 1 only. It establishes the frontend
foundation and visual structure. It does not implement Firebase
authentication, Firestore data access, real imports, or production
business calculations.

### Prompt

Modify the existing project. Do not create a new project.

You are a senior frontend engineer and UI/UX designer. Build Module 1
--- Foundation & UI Design for an internal university Curriculum Quality
Monitoring web application.

#### 1. Objective

Create a polished, responsive React + TypeScript application foundation
for a university executive dashboard that monitors curriculum quality at
University, Faculty, and Curriculum levels.

The design should take layout inspiration from the user-provided
PlushPlan dashboard reference image: a left navigation sidebar, a top
header, compact summary areas, and clear content sections. Adapt it into
a professional academic analytics product. Do not copy the playful
storybook texture or decorative elements literally.

#### 2. Technology and constraints

-   Use the existing project's framework and build setup. If the project
    is already React + TypeScript, preserve it.
-   Do not replace the framework or rebuild the project structure
    unnecessarily.
-   Do not add Firebase packages or configure Firebase in this module.
-   Do not add paid services, backend services, Cloud Functions, or API
    keys.
-   Use local sample/demo data only, clearly labeled as demonstration
    data.
-   Do not claim that sample data is live or connected to university
    systems.
-   Use a suitable chart library only if one is already installed. If
    none is installed, prefer simple CSS/SVG charts or a lightweight
    solution only if necessary.
-   Keep components reusable and TypeScript types explicit.

#### 3. Visual design

Create a "Professional Academic Dashboard" visual system:

-   Primary colors: calm academic blue and teal/green.
-   Background: white or very light cool gray.
-   Use restrained pastel accents for categories and status.
-   Use readable dark text with sufficient contrast.
-   Use a Thai-capable font such as Sarabun or Noto Sans Thai, with
    sensible fallback fonts.
-   Use B.E. academic-year labels, for example "ปีการศึกษา 2569".
-   Use subtle rounded corners, light borders, and restrained shadows.
-   Avoid excessive gradients, decorative clouds, flowers, fabric
    textures, or ornamental illustrations.
-   Avoid excessive cards and nested panels.
-   Maintain clear hierarchy, generous spacing, and readable
    charts/tables.
-   Design desktop-first but ensure responsive behavior on tablet and
    mobile.

#### 4. Application shell

Build a consistent application shell containing:

**Left sidebar** - University/app identity text: "Curriculum Quality
Monitoring" - University Overview - Faculty Overview - Curriculum
Profile - Curriculum Comparison - Reports & Analytics - Data
Management - System Administration

For Module 1, these navigation items may navigate between the relevant
screen shells. Do not imply that unimplemented functions are already
operational. Mark administrative areas as "UI preview" or disable them
with a clear explanation if no screen has been built.

**Top header** - Current page title and short contextual description. -
Academic-year selector with sample B.E. years. - User profile area
labeled "Demo User". - A visible "Demo data" indicator. - Do not create
a fake login flow.

**Responsive behavior** - Sidebar collapses to a mobile navigation
drawer or compact menu. - Filters wrap or stack on narrow screens. -
Tables remain usable on small screens through horizontal scrolling or a
suitable responsive layout. - No horizontal overflow at normal viewport
sizes.

#### 5. Main screen shells

Create these four executive screens:

**A. University Overview** - Page heading:
"ภาพรวมคุณภาพหลักสูตรระดับมหาวิทยาลัย" - Filters: Academic Year and Faculty. -
Summary metrics: number of faculties, number of curricula, number of
instructors, number of students. - Indicator status summary with clearly
labeled categories. - Actual-versus-target overview using sample data. -
Historical trend chart using sample data. - A small data
freshness/source area showing "ข้อมูลตัวอย่าง --- ยังไม่ได้เชื่อมต่อแหล่งข้อมูลจริง".

**B. Faculty Overview** - Page heading: "ภาพรวมคุณภาพหลักสูตรระดับคณะ" -
Faculty selector and academic-year selector. - Faculty summary
metrics. - A readable curriculum table with curriculum code, curriculum
name, selected indicator values, and data status. - A compact chart or
visual comparison using sample data. - Clearly identify all figures as
demo data.

**C. Curriculum Profile** - Page heading: "ข้อมูลคุณภาพหลักสูตร" - Curriculum
selector and academic-year selector. - Curriculum identity area with
curriculum code, name, faculty, and academic year. - Create five
tabs: 1. Overview 2. Faculty & Students 3. Quality Indicators 4.
Performance Trend 5. Data Sources - Populate with limited, coherent
sample data. - Clearly show zero separately from missing data.

**D. Curriculum Comparison** - Page heading: "เปรียบเทียบคุณภาพหลักสูตร" - UI
controls to select 2--5 curricula. - Academic-year selector. - Indicator
selector. - Comparison chart and a detailed comparison table. - Clearly
label the data as sample/demo data. - Do not show an overall quality
score or rank.

#### 6. Shared filters and UI components

Create reusable components where appropriate:

-   AcademicYearSelect
-   FacultySelect
-   CurriculumSelect
-   IndicatorSelect
-   SummaryMetric
-   StatusBadge
-   ActualTargetDisplay
-   DataSourceNote
-   EmptyState
-   LoadingState
-   ErrorState
-   ResponsiveDataTable

Filters should have working local UI state in this module. For example,
changing the selected academic year should update the selected value and
the visible demo context where practical. Do not pretend that the
filters query a real database.

#### 7. Sample data rules

-   Use fictional, clearly labeled demo records.
-   Use consistent academic-year values in B.E.
-   Include examples of available, zero, and missing data.
-   Use realistic but explicitly fictional faculty and curriculum names.
-   Do not include personal information or real instructor identities.
-   Do not calculate University or Faculty aggregates from curriculum
    values because the aggregation policy has not yet been approved.
-   Any displayed aggregate demo values must be explicitly defined as
    independent sample values, not derived results.

#### 8. Navigation and interaction

-   Sidebar navigation must switch between the four screen shells.
-   Academic-year and relevant page filters must respond to user input.
-   Curriculum tabs must switch content.
-   Comparison selection must enforce a maximum of five curricula and a
    minimum of two before showing a comparison result.
-   Any not-yet-implemented action must be visibly disabled or clearly
    identified as a preview. Do not create inert buttons that look
    operational.
-   Provide clear empty, loading, and error visual states, even though
    this module uses local demo data.

#### 9. Accessibility and quality

-   Use semantic HTML and accessible labels.
-   Ensure keyboard focus is visible.
-   Use sufficient color contrast.
-   Do not communicate status by color alone; include text labels.
-   Keep typography and spacing consistent.
-   Avoid unnecessary animations.
-   Ensure the app builds without TypeScript errors and has no obvious
    console errors.

#### 10. Preserve and out of scope

Preserve existing working project configuration and unrelated code.

Out of scope for Module 1: - Firebase Authentication and Google
Sign-In. - Allowlist and role enforcement. - Firestore database and
Security Rules. - Real Excel/CSV import. - Real indicator or target
management. - Real calculations or automatic aggregation. - Real reports
or exports. - External system integration. - AI features.

Do not add fake implementations for these features.

#### 11. Definition of Done

Module 1 is implemented when:

-   The application starts successfully.
-   The shared layout and navigation are consistent.
-   All four executive screen shells are accessible through navigation.
-   The UI follows the professional academic design direction.
-   Thai text and B.E. academic-year labels display correctly.
-   Filters, tabs, and comparison selection work locally as specified.
-   Demo data is clearly distinguished from real data.
-   Responsive layouts work at desktop, tablet, and mobile widths.
-   No unrelated existing features or project configuration have been
    rewritten.

At the end, summarize the files/components created or changed, identify
any limitations, and provide concise manual test instructions. Do not
claim the module is verified; the user must test it.

------------------------------------------------------------------------

## How to test Module 1

1.  Run the app and confirm the landing page loads without errors.
2.  Click each sidebar item and confirm the four executive screen shells
    open.
3.  Change the academic-year and faculty filters and confirm the
    selected values update.
4.  Open the Curriculum Profile and switch between all five tabs.
5.  In Curriculum Comparison, try selecting one, two, and more than five
    curricula; verify the minimum and maximum rules.
6.  Resize the browser to tablet and mobile widths; check that
    navigation, filters, charts, and tables remain usable.

If something fails, send the exact error message and, if possible, a
screenshot of the browser console and the affected screen. Do not
proceed to Module 2 until Module 1 has been tested and any blocking
issues have been repaired.
