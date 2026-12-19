import {
  createInitialDemoDatabase,
  makeAvatarDataUrl,
  WORKSHOP_IMAGE_PRESETS,
} from '../data/demoSeed';
import type {
  CheckIn,
  DemoDatabase,
  Registration,
  ScanParticipantInfo,
  ScanResult,
  UserProfile,
  UserRole,
  Workshop,
  WorkshopWithStats,
} from '../types';

const DB_STORAGE_KEY = 'quadrant_demo_db_v2';
const SESSION_STORAGE_KEY = 'quadrant_demo_session_uid_v2';

export function generateId(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => chars[b % chars.length]).join('')}`;
}

export function generateParticipantId(): string {
  return generateId(`WP-${new Date().getFullYear()}`);
}

export function generateQrToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (b) => chars[b % chars.length]).join('');
  return `QWP-${raw.slice(0, 6)}-${raw.slice(6, 12)}-${raw.slice(12, 16)}`;
}

export function compressImageToDataUrl(
  file: File,
  maxDim = 240,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function loadDemoDatabase(): DemoDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDemoDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (
      !parsed ||
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.workshops) ||
      !Array.isArray(parsed.registrations) ||
      !Array.isArray(parsed.checkIns) ||
      !Array.isArray(parsed.gateAssignments)
    ) {
      const seeded = createInitialDemoDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed;
  } catch {
    const seeded = createInitialDemoDatabase();
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      // Ignore storage quota errors
    }
    return seeded;
  }
}

export function saveDemoDatabase(db: DemoDatabase): DemoDatabase {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw new Error('Browser storage is full. Try uploading a smaller photo or resetting demo data.');
  }
  return db;
}

export function resetDemoDatabase(): DemoDatabase {
  const seeded = createInitialDemoDatabase();
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUserId(uid: string | null): void {
  try {
    if (uid) {
      localStorage.setItem(SESSION_STORAGE_KEY, uid);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export function computeWorkshopsWithStats(db: DemoDatabase): WorkshopWithStats[] {
  const regCounts = new Map<string, number>();
  const ciCounts = new Map<string, number>();

  for (const r of db.registrations) {
    regCounts.set(r.workshopId, (regCounts.get(r.workshopId) || 0) + 1);
  }
  for (const c of db.checkIns) {
    ciCounts.set(c.workshopId, (ciCounts.get(c.workshopId) || 0) + 1);
  }

  return [...db.workshops]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((ws) => {
      const registeredCount = regCounts.get(ws.workshopId) || 0;
      const checkedInCount = ciCounts.get(ws.workshopId) || 0;
      return {
        ...ws,
        registeredCount,
        checkedInCount,
        availableSeats: Math.max(0, ws.capacity - registeredCount),
      };
    });
}

export function authenticateDemoUser(
  db: DemoDatabase,
  identifier: string,
  password: string,
  expectedRole?: UserRole
): UserProfile {
  const norm = identifier.trim().toLowerCase();
  if (!norm || !password) {
    throw new Error('Please enter both your email/username and password.');
  }
  const user = db.users.find((u) => {
    const emailLower = u.email.toLowerCase();
    const usernamePart = emailLower.split('@')[0];
    return emailLower === norm || usernamePart === norm;
  });
  if (!user || user.password !== password) {
    throw new Error('Invalid email/username or password. Please try again.');
  }
  if (expectedRole && user.role !== expectedRole) {
    const label =
      expectedRole === 'admin'
        ? 'Admin'
        : expectedRole === 'organizer'
          ? 'Gate Organizer'
          : 'Participant';
    throw new Error(
      `This account is not authorized for ${label} access. Please use the correct login portal.`
    );
  }
  return user;
}

export function registerNewParticipant(
  db: DemoDatabase,
  payload: {
    fullName: string;
    email: string;
    password: string;
    mobile: string;
    college: string;
    course: string;
    academicYear: string;
    photoURL: string;
    workshopIds: string[];
  }
): { db: DemoDatabase; user: UserProfile } {
  const normEmail = payload.email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
    throw new Error('An account with this email already exists. Please log in instead.');
  }
  if (!payload.workshopIds.length) {
    throw new Error('Please select at least one workshop to register.');
  }

  // Validate capacity & active status
  const stats = new Map(computeWorkshopsWithStats(db).map((w) => [w.workshopId, w]));
  for (const wsId of payload.workshopIds) {
    const ws = stats.get(wsId);
    if (!ws) throw new Error('Selected workshop no longer exists.');
    if (!ws.isActive) throw new Error(`${ws.title} is currently closed.`);
    if (ws.availableSeats <= 0) throw new Error(`${ws.title} is full.`);
  }

  const uid = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const participantId = generateParticipantId();
  const qrToken = generateQrToken();
  const now = new Date().toISOString();

  const initials = payload.fullName
    .trim()
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2);

  const newUser: UserProfile = {
    uid,
    fullName: payload.fullName.trim(),
    email: normEmail,
    password: payload.password,
    mobile: payload.mobile.trim(),
    college: payload.college.trim(),
    course: payload.course.trim(),
    academicYear: payload.academicYear,
    photoURL: payload.photoURL || makeAvatarDataUrl(initials || 'ST', '#2563eb', '#06b6d4'),
    participantId,
    qrToken,
    role: 'student',
    isSample: false,
    createdAt: now,
  };

  const newRegistrations: Registration[] = payload.workshopIds.map((wsId) => ({
    registrationId: `${wsId}__${uid}`,
    studentUid: uid,
    workshopId: wsId,
    participantId,
    isSample: false,
    registeredAt: now,
  }));

  const nextDb = saveDemoDatabase({
    ...db,
    users: [newUser, ...db.users],
    registrations: [...newRegistrations, ...db.registrations],
  });

  return { db: nextDb, user: newUser };
}

export function enrollExistingStudent(
  db: DemoDatabase,
  payload: {
    user: UserProfile;
    fullName?: string;
    mobile?: string;
    college?: string;
    course?: string;
    academicYear?: string;
    photoURL?: string;
    workshopIds: string[];
  }
): { db: DemoDatabase; user: UserProfile } {
  const { user } = payload;
  const stats = new Map(computeWorkshopsWithStats(db).map((w) => [w.workshopId, w]));
  const existingSet = new Set(
    db.registrations.filter((r) => r.studentUid === user.uid).map((r) => r.workshopId)
  );

  const toAdd = payload.workshopIds.filter((id) => !existingSet.has(id));
  for (const wsId of toAdd) {
    const ws = stats.get(wsId);
    if (!ws) throw new Error('Selected workshop no longer exists.');
    if (!ws.isActive) throw new Error(`${ws.title} is currently closed.`);
    if (ws.availableSeats <= 0) throw new Error(`${ws.title} is full.`);
  }

  const participantId = user.participantId || generateParticipantId();
  const qrToken = user.qrToken || generateQrToken();
  const now = new Date().toISOString();

  const updatedUser: UserProfile = {
    ...user,
    fullName: payload.fullName?.trim() || user.fullName,
    mobile: payload.mobile?.trim() || user.mobile,
    college: payload.college?.trim() || user.college,
    course: payload.course?.trim() || user.course,
    academicYear: payload.academicYear || user.academicYear,
    photoURL: payload.photoURL || user.photoURL,
    participantId,
    qrToken,
  };

  const addedRegs: Registration[] = toAdd.map((wsId) => ({
    registrationId: `${wsId}__${user.uid}`,
    studentUid: user.uid,
    workshopId: wsId,
    participantId,
    isSample: user.isSample,
    registeredAt: now,
  }));

  const nextDb = saveDemoDatabase({
    ...db,
    users: db.users.map((u) => (u.uid === user.uid ? updatedUser : u)),
    registrations: [...addedRegs, ...db.registrations],
  });

  return { db: nextDb, user: updatedUser };
}

export function upsertWorkshop(
  db: DemoDatabase,
  ws: Partial<Workshop>,
  existing?: Workshop
): DemoDatabase {
  const workshopId =
    existing?.workshopId ||
    ws.workshopId ||
    `ws-${(ws.code || 'new')}-${Date.now().toString(36)}`
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-');

  const nextWorkshop: Workshop = {
    workshopId,
    code: String(ws.code || `WS-0${db.workshops.length + 1}`).trim().toUpperCase(),
    title: String(ws.title || '').trim(),
    description: String(ws.description || '').trim(),
    instructor: String(ws.instructor || '').trim(),
    instructorOrg: String(ws.instructorOrg || '').trim(),
    topics: Array.isArray(ws.topics) ? ws.topics : [],
    prerequisites: String(ws.prerequisites || 'None').trim(),
    learningOutcomes: Array.isArray(ws.learningOutcomes) ? ws.learningOutcomes : [],
    eligibility: String(ws.eligibility || 'Open to all students').trim(),
    date: String(ws.date || new Date().toISOString().slice(0, 10)),
    startTime: String(ws.startTime || '09:30'),
    endTime: String(ws.endTime || '12:30'),
    duration: String(ws.duration || '3 hours').trim(),
    capacity: Math.max(1, Math.min(1000, Math.round(Number(ws.capacity || 100)))),
    venue: String(ws.venue || '').trim(),
    building: String(ws.building || '').trim(),
    floor: String(ws.floor || '').trim(),
    room: String(ws.room || '').trim(),
    imageURL: String(ws.imageURL || WORKSHOP_IMAGE_PRESETS[0].url),
    isActive: ws.isActive !== false,
    isSample: existing ? existing.isSample : false,
  };

  const workshops = existing
    ? db.workshops.map((w) => (w.workshopId === existing.workshopId ? nextWorkshop : w))
    : [...db.workshops, nextWorkshop];

  return saveDemoDatabase({ ...db, workshops });
}

export function toggleWorkshopActiveStatus(
  db: DemoDatabase,
  workshopId: string
): DemoDatabase {
  return saveDemoDatabase({
    ...db,
    workshops: db.workshops.map((w) =>
      w.workshopId === workshopId ? { ...w, isActive: !w.isActive } : w
    ),
  });
}

export function deleteWorkshopById(db: DemoDatabase, workshopId: string): DemoDatabase {
  return saveDemoDatabase({
    ...db,
    workshops: db.workshops.filter((w) => w.workshopId !== workshopId),
    registrations: db.registrations.filter((r) => r.workshopId !== workshopId),
    checkIns: db.checkIns.filter((c) => c.workshopId !== workshopId),
    gateAssignments: db.gateAssignments.filter((a) => a.workshopId !== workshopId),
  });
}

export function assignOrCreateGateAccount(
  db: DemoDatabase,
  payload: {
    existingOrganizerUid?: string;
    fullName?: string;
    email?: string;
    password?: string;
    workshopId: string;
  }
): DemoDatabase {
  const ws = db.workshops.find((w) => w.workshopId === payload.workshopId);
  if (!ws) throw new Error('Select a valid workshop.');

  let users = [...db.users];
  let organizer: UserProfile | undefined;

  if (payload.existingOrganizerUid) {
    organizer = users.find((u) => u.uid === payload.existingOrganizerUid);
    if (!organizer) throw new Error('Selected organizer not found.');
  } else {
    const emailNorm = (payload.email || '').trim().toLowerCase();
    if (!emailNorm) throw new Error('Enter an email address for the gate organizer.');
    organizer = users.find((u) => u.email.toLowerCase() === emailNorm);
    if (!organizer) {
      if (!payload.fullName?.trim()) throw new Error('Enter the organizer full name.');
      if (!payload.password || payload.password.length < 6) {
        throw new Error('Set a password of at least 6 characters.');
      }
      const initials = payload.fullName
        .trim()
        .split(/\s+/)
        .map((p) => p[0] || '')
        .join('')
        .slice(0, 2);
      organizer = {
        uid: `usr-gate-${Date.now().toString(36)}`,
        fullName: payload.fullName.trim(),
        email: emailNorm,
        password: payload.password,
        mobile: '',
        college: 'Quadrant Institute of Technology',
        course: 'Gate Operations',
        academicYear: 'Staff',
        photoURL: makeAvatarDataUrl(initials || 'GT', '#0891b2', '#4f46e5'),
        participantId: '',
        qrToken: '',
        role: 'organizer',
        isSample: false,
        createdAt: new Date().toISOString(),
      };
      users = [...users, organizer];
    } else if (organizer.role === 'student') {
      organizer = { ...organizer, role: 'organizer' };
      users = users.map((u) => (u.uid === organizer!.uid ? organizer! : u));
    }
  }

  const assignId = `${organizer.uid}__${ws.workshopId}`;
  const exists = db.gateAssignments.some((a) => a.id === assignId);
  const gateAssignments = exists
    ? db.gateAssignments
    : [
        ...db.gateAssignments,
        {
          id: assignId,
          organizerUid: organizer.uid,
          workshopId: ws.workshopId,
          assignedAt: new Date().toISOString(),
        },
      ];

  return saveDemoDatabase({ ...db, users, gateAssignments });
}

export function removeGateAssignmentById(
  db: DemoDatabase,
  assignmentId: string
): DemoDatabase {
  return saveDemoDatabase({
    ...db,
    gateAssignments: db.gateAssignments.filter((a) => a.id !== assignmentId),
  });
}

function buildParticipantInfo(
  db: DemoDatabase,
  user: UserProfile
): ScanParticipantInfo {
  const wsMap = new Map(db.workshops.map((w) => [w.workshopId, w]));
  const regIds = db.registrations
    .filter((r) => r.studentUid === user.uid)
    .map((r) => r.workshopId);

  return {
    uid: user.uid,
    participantId: user.participantId,
    qrToken: user.qrToken,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    college: user.college,
    course: user.course,
    academicYear: user.academicYear,
    photoURL: user.photoURL,
    isSample: user.isSample,
    registeredWorkshopIds: regIds,
    registeredWorkshopTitles: regIds.map((id) => wsMap.get(id)?.title || id),
  };
}

/**
 * Looks up a scanned QR code token OR manually entered Participant ID against localStorage records.
 * Returns the exact verification result without fabricating or simulating matches.
 */
export function evaluateScanCode(
  _db: DemoDatabase,
  params: {
    workshopId: string;
    rawCode: string;
    organizer: UserProfile;
    autoConfirm?: boolean;
  }
): { result: ScanResult; updatedDb?: DemoDatabase } {
  const { workshopId, rawCode, organizer, autoConfirm } = params;
  const freshDb = loadDemoDatabase();
  const now = new Date().toISOString();
  const ws = freshDb.workshops.find((w) => w.workshopId === workshopId);
  const workshopTitle = ws?.title || workshopId;

  // Verify organizer authorization
  if (organizer.role !== 'admin') {
    const allowed = freshDb.gateAssignments.some(
      (a) => a.organizerUid === organizer.uid && a.workshopId === workshopId
    );
    if (!allowed) {
      return {
        updatedDb: freshDb,
        result: {
          kind: 'unauthorized',
          headline: 'UNAUTHORIZED',
          message: 'Your gate account is not assigned to this workshop.',
          workshopId,
          workshopTitle,
          scannedAt: now,
        },
      };
    }
  }

  const cleaned = rawCode.trim();
  if (!cleaned) {
    return {
      updatedDb: freshDb,
      result: {
        kind: 'invalid',
        headline: 'INVALID QR',
        message: 'Empty code scanned. Please try again.',
        workshopId,
        workshopTitle,
        scannedAt: now,
      },
    };
  }

  const upper = cleaned.toUpperCase();
  // Match either exact QR token OR Participant ID (backup manual lookup)
  const participant = freshDb.users.find(
    (u) =>
      u.role === 'student' &&
      ((u.qrToken && u.qrToken.toUpperCase() === upper) ||
        (u.participantId && u.participantId.toUpperCase() === upper))
  );

  if (!participant) {
    return {
      updatedDb: freshDb,
      result: {
        kind: 'invalid',
        headline: 'INVALID QR',
        message: 'No matching participant pass was found in local records.',
        workshopId,
        workshopTitle,
        scannedAt: now,
      },
    };
  }

  const info = buildParticipantInfo(freshDb, participant);
  const isRegistered = info.registeredWorkshopIds.includes(workshopId);

  if (!isRegistered) {
    return {
      updatedDb: freshDb,
      result: {
        kind: 'not-registered',
        headline: 'NOT REGISTERED',
        message: `${participant.fullName} is not registered for ${workshopTitle}.`,
        workshopId,
        workshopTitle,
        scannedAt: now,
        participant: info,
      },
    };
  }

  const currentCheckIns = freshDb.checkIns;
  const existingCheckIn = currentCheckIns.find(
    (c) =>
      c.workshopId === workshopId &&
      (c.studentUid === participant.uid ||
        (participant.participantId &&
          c.participantId.toUpperCase() === participant.participantId.toUpperCase()))
  );

  if (existingCheckIn) {
    return {
      updatedDb: freshDb,
      result: {
        kind: 'duplicate',
        headline: 'ERROR — ALREADY CHECKED IN',
        message: `Entry denied. ${participant.fullName} (${participant.participantId}) already used this pass at ${new Date(
          existingCheckIn.checkedInAt
        ).toLocaleTimeString()}. Duplicate entry is not allowed.`,
        workshopId,
        workshopTitle,
        scannedAt: now,
        previousCheckedInAt: existingCheckIn.checkedInAt,
        participant: info,
      },
    };
  }

  if (autoConfirm) {
    const checkIn: CheckIn = {
      checkInId: `${workshopId}__${participant.uid}`,
      studentUid: participant.uid,
      workshopId,
      organizerUid: organizer.uid,
      participantId: participant.participantId,
      isSample: participant.isSample,
      checkedInAt: now,
    };
    const updatedDb = saveDemoDatabase({
      ...freshDb,
      checkIns: [checkIn, ...currentCheckIns],
    });
    return {
      updatedDb,
      result: {
        kind: 'approved',
        headline: 'ENTRY APPROVED',
        message: `${participant.fullName} checked in to ${workshopTitle}. This pass is now marked as used for this workshop.`,
        workshopId,
        workshopTitle,
        scannedAt: now,
        participant: info,
      },
    };
  }

  return {
    result: {
      kind: 'ready',
      headline: 'PASS VERIFIED — CONFIRM ENTRY',
      message: `Valid registration for ${workshopTitle}. Verify the participant photo and approve entry.`,
      workshopId,
      workshopTitle,
      scannedAt: now,
      participant: info,
    },
  };
}

export function confirmEntryCheckIn(
  _db: DemoDatabase,
  params: {
    workshopId: string;
    studentUid: string;
    organizer: UserProfile;
  }
): { db: DemoDatabase; result: ScanResult } {
  const freshDb = loadDemoDatabase();
  const now = new Date().toISOString();
  const ws = freshDb.workshops.find((w) => w.workshopId === params.workshopId);
  const workshopTitle = ws?.title || params.workshopId;
  const participant = freshDb.users.find((u) => u.uid === params.studentUid);
  if (!participant) {
    return {
      db: freshDb,
      result: {
        kind: 'invalid',
        headline: 'INVALID QR',
        message: 'Participant record not found.',
        workshopId: params.workshopId,
        workshopTitle,
        scannedAt: now,
      },
    };
  }

  const info = buildParticipantInfo(freshDb, participant);
  const duplicate = freshDb.checkIns.find(
    (c) =>
      c.workshopId === params.workshopId &&
      (c.studentUid === params.studentUid ||
        (participant.participantId &&
          c.participantId.toUpperCase() === participant.participantId.toUpperCase()))
  );
  if (duplicate) {
    return {
      db: freshDb,
      result: {
        kind: 'duplicate',
        headline: 'ERROR — ALREADY CHECKED IN',
        message: `Entry denied. ${participant.fullName} (${participant.participantId}) already used this pass at ${new Date(
          duplicate.checkedInAt
        ).toLocaleTimeString()}. Duplicate entry is not allowed.`,
        workshopId: params.workshopId,
        workshopTitle,
        scannedAt: now,
        previousCheckedInAt: duplicate.checkedInAt,
        participant: info,
      },
    };
  }

  const checkIn: CheckIn = {
    checkInId: `${params.workshopId}__${participant.uid}`,
    studentUid: participant.uid,
    workshopId: params.workshopId,
    organizerUid: params.organizer.uid,
    participantId: participant.participantId,
    isSample: participant.isSample,
    checkedInAt: now,
  };

  const nextDb = saveDemoDatabase({
    ...freshDb,
    checkIns: [checkIn, ...freshDb.checkIns],
  });

  return {
    db: nextDb,
    result: {
      kind: 'approved',
      headline: 'ENTRY APPROVED',
      message: `${participant.fullName} checked in to ${workshopTitle} at ${new Date(
        now
      ).toLocaleTimeString()}.`,
      workshopId: params.workshopId,
      workshopTitle,
      scannedAt: now,
      participant: info,
    },
  };
}
