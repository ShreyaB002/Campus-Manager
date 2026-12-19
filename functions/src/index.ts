import crypto from 'node:crypto';
import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

admin.initializeApp();

const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-2c00ed22-2fe1-465c-ae0b-e06a0ec27254';
const db = admin.firestore();
if (DATABASE_ID && DATABASE_ID !== '(default)') {
  db.settings({ databaseId: DATABASE_ID } as FirebaseFirestore.Settings);
}

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'shreyabhuimbar002@gmail.com').toLowerCase();

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw.trim()).digest('hex');
}

async function assertAdmin(uid: string, tokenEmail?: string, emailVerified?: boolean) {
  if (emailVerified && tokenEmail?.toLowerCase() === ADMIN_EMAIL) {
    return;
  }
  const snap = await db.collection('users').doc(uid).get();
  if (snap.data()?.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Administrator role required.');
  }
}

/**
 * Atomically validates a scanned QR token, verifies organizer workshop assignment,
 * checks registration eligibility, blocks duplicate check-ins, and records attendance
 * with a server timestamp.
 */
export const validateAndCheckIn = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const organizerUid = request.auth.uid;
  const workshopId = typeof request.data?.workshopId === 'string' ? request.data.workshopId.trim() : '';
  const qrToken = typeof request.data?.qrToken === 'string' ? request.data.qrToken.trim() : '';

  if (!workshopId || !qrToken) {
    throw new HttpsError('invalid-argument', 'workshopId and qrToken are required.');
  }

  const isAdmin =
    Boolean(request.auth.token.email_verified) &&
    request.auth.token.email?.toLowerCase() === ADMIN_EMAIL;

  const assignmentDoc = await db.collection('gateAssignments').doc(`${organizerUid}__${workshopId}`).get();
  const userDoc = await db.collection('users').doc(organizerUid).get();
  if (!isAdmin && userDoc.data()?.role !== 'admin' && !assignmentDoc.exists) {
    return {
      kind: 'unauthorized',
      message: 'Unauthorized organizer. You are not assigned to this workshop.',
      workshopId,
    };
  }

  const tokenHash = sha256Hex(qrToken);
  const tokenSnap = await db.collection('qrTokens').doc(tokenHash).get();
  if (!tokenSnap.exists || tokenSnap.data()?.revoked === true) {
    return {
      kind: 'invalid',
      message: 'Invalid QR code. No active pass matches this token.',
      workshopId,
    };
  }

  const tokenData = tokenSnap.data()!;
  const studentUid = String(tokenData.studentUid);
  const participantId = String(tokenData.participantId);

  const result = await db.runTransaction(async (tx) => {
    const regRef = db.collection('registrations').doc(`${workshopId}__${studentUid}`);
    const checkInRef = db.collection('checkIns').doc(`${workshopId}__${studentUid}`);
    const wsRef = db.collection('workshops').doc(workshopId);
    const studentRef = db.collection('users').doc(studentUid);

    const [regSnap, checkInSnap, wsSnap, studentSnap] = await Promise.all([
      tx.get(regRef),
      tx.get(checkInRef),
      tx.get(wsRef),
      tx.get(studentRef),
    ]);

    if (!wsSnap.exists) {
      throw new HttpsError('not-found', 'Workshop not found.');
    }

    const sData = studentSnap.data() || {};
    const studentRegsSnap = await db
      .collection('registrations')
      .where('studentUid', '==', studentUid)
      .limit(10)
      .get();

    const participant = {
      uid: studentUid,
      participantId,
      fullName: String(sData.fullName || tokenData.fullName || ''),
      email: String(sData.email || ''),
      college: String(sData.college || tokenData.college || ''),
      course: String(sData.course || tokenData.course || ''),
      academicYear: String(sData.academicYear || tokenData.academicYear || ''),
      photoURL: String(sData.photoURL || tokenData.photoURL || ''),
      registeredWorkshopIds: studentRegsSnap.docs.map((d) => String(d.data().workshopId)),
    };

    if (!regSnap.exists || regSnap.data()?.registrationStatus !== 'confirmed') {
      return {
        kind: 'not-registered',
        message: 'Not registered for this workshop.',
        workshopId,
        workshopTitle: String(wsSnap.data()?.title || workshopId),
        participant,
      };
    }

    if (checkInSnap.exists) {
      const prevTs = checkInSnap.data()?.checkedInAt?.toDate?.()?.toISOString?.() || null;
      return {
        kind: 'duplicate',
        message: prevTs
          ? `Duplicate entry. Already checked in at ${new Date(prevTs).toLocaleTimeString()}.`
          : 'Duplicate entry. Attendance already recorded.',
        workshopId,
        workshopTitle: String(wsSnap.data()?.title || workshopId),
        previousCheckedInAt: prevTs,
        participant,
      };
    }

    tx.set(checkInRef, {
      checkInId: `${workshopId}__${studentUid}`,
      studentUid,
      workshopId,
      organizerUid,
      participantId,
      studentName: participant.fullName,
      studentCollege: participant.college,
      checkedInAt: admin.firestore.FieldValue.serverTimestamp(),
      checkInStatus: 'checked_in',
    });

    tx.update(wsRef, {
      checkedInCount: admin.firestore.FieldValue.increment(1),
    });

    return {
      kind: 'approved',
      message: 'Entry approved. Attendance recorded with server timestamp.',
      workshopId,
      workshopTitle: String(wsSnap.data()?.title || workshopId),
      participant,
    };
  });

  return result;
});

/**
 * Administrator-only Cloud Function to securely assign a gate organizer role
 * and map them to a specific workshop.
 */
export const assignOrganizerRole = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  await assertAdmin(request.auth.uid, request.auth.token.email, request.auth.token.email_verified);

  const email = typeof request.data?.email === 'string' ? request.data.email.trim().toLowerCase() : '';
  const workshopId = typeof request.data?.workshopId === 'string' ? request.data.workshopId.trim() : '';

  if (!email || !workshopId) {
    throw new HttpsError('invalid-argument', 'Organizer email and workshopId are required.');
  }

  const userRecord = await admin.auth().getUserByEmail(email);
  const wsSnap = await db.collection('workshops').doc(workshopId).get();
  if (!wsSnap.exists) {
    throw new HttpsError('not-found', 'Workshop not found.');
  }

  const existingClaims = userRecord.customClaims || {};
  await admin.auth().setCustomUserClaims(userRecord.uid, {
    ...existingClaims,
    role: 'organizer',
  });

  await db.collection('users').doc(userRecord.uid).set(
    {
      role: 'organizer',
    },
    { merge: true }
  );

  await db.collection('gateAssignments').doc(`${userRecord.uid}__${workshopId}`).set({
    id: `${userRecord.uid}__${workshopId}`,
    organizerUid: userRecord.uid,
    organizerEmail: email,
    organizerName: userRecord.displayName || email.split('@')[0],
    workshopId,
    workshopTitle: String(wsSnap.data()?.title || workshopId),
    assignedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { ok: true, organizerUid: userRecord.uid };
});
