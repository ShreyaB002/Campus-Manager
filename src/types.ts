export type UserRole = 'student' | 'organizer' | 'admin';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  password: string; // Local demo mode only — never production auth
  mobile: string;
  college: string;
  course: string;
  academicYear: string;
  photoURL: string;
  participantId: string;
  qrToken: string;
  role: UserRole;
  isSample: boolean;
  createdAt: string;
}

export interface Workshop {
  workshopId: string;
  code: string;
  title: string;
  description: string;
  instructor: string;
  instructorOrg: string;
  topics: string[];
  prerequisites: string;
  learningOutcomes: string[];
  eligibility: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: string;
  capacity: number;
  venue: string;
  building: string;
  floor: string;
  room: string;
  imageURL: string;
  isActive: boolean;
  isSample: boolean;
}

export interface WorkshopWithStats extends Workshop {
  registeredCount: number;
  checkedInCount: number;
  availableSeats: number;
}

export interface Registration {
  registrationId: string; // `${workshopId}__${studentUid}`
  studentUid: string;
  workshopId: string;
  participantId: string;
  isSample: boolean;
  registeredAt: string;
}

export interface CheckIn {
  checkInId: string; // `${workshopId}__${studentUid}`
  studentUid: string;
  workshopId: string;
  organizerUid: string;
  participantId: string;
  isSample: boolean;
  checkedInAt: string;
}

export interface GateAssignment {
  id: string; // `${organizerUid}__${workshopId}`
  organizerUid: string;
  workshopId: string;
  assignedAt: string;
}

export interface DemoDatabase {
  version: number;
  users: UserProfile[];
  workshops: Workshop[];
  registrations: Registration[];
  checkIns: CheckIn[];
  gateAssignments: GateAssignment[];
}

export type ScanKind =
  | 'ready'
  | 'approved'
  | 'duplicate'
  | 'not-registered'
  | 'invalid'
  | 'unauthorized';

export interface ScanParticipantInfo {
  uid: string;
  participantId: string;
  qrToken: string;
  fullName: string;
  email: string;
  mobile: string;
  college: string;
  course: string;
  academicYear: string;
  photoURL: string;
  isSample: boolean;
  registeredWorkshopIds: string[];
  registeredWorkshopTitles: string[];
}

export interface ScanResult {
  kind: ScanKind;
  headline: string;
  message: string;
  workshopId: string;
  workshopTitle: string;
  scannedAt: string;
  previousCheckedInAt?: string;
  participant?: ScanParticipantInfo;
}

export type AppView =
  | 'login'
  | 'login-admin'
  | 'login-gate'
  | 'login-participant'
  | 'register'
  | 'student'
  | 'organizer'
  | 'admin';
