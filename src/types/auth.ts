import type { Timestamp } from 'firebase/firestore';
import type { NavigationSectionId } from './curriculum';

export type AppRole =
  | 'universityExecutive'
  | 'facultyExecutive'
  | 'curriculumExecutive'
  | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  role: AppRole;
  facultyIds: string[];
  curriculumIds: string[];
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy?: string;
  updatedBy?: string;
}

export type AuthGateStatus =
  | 'loading'
  | 'signedOut'
  | 'authenticatedPendingProfile'
  | 'authorized'
  | 'notAllowlisted'
  | 'inactive'
  | 'invalidRoleOrScope'
  | 'configurationError';

export interface ResolvedUserScope {
  role: AppRole;
  canAccessAllFaculties: boolean;
  canAccessAllCurricula: boolean;
  allowedFacultyIds: string[];
  allowedCurriculumIds: string[];
  allowedSections: NavigationSectionId[];
  defaultSection: NavigationSectionId;
  isReadOnly: boolean;
}

export type AuditActionType =
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED';

export interface AuditLogEntry {
  id: string;
  action: AuditActionType;
  actorUid: string;
  actorEmail: string;
  targetUid: string;
  summary: string;
  createdAt: Timestamp | null;
}

export interface RouteDenyReason {
  titleTh: string;
  descriptionTh: string;
  attemptedTarget: string;
}
