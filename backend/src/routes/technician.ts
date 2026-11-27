
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { adminDb } from '../config/firebase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

router.use(verifyToken);

const updateWorkSchema = z.object({
  status: z.enum(['in_progress', 'resolved']),
  resolutionNotes: z.string().trim().max(2000).optional(),
});

async function getTechnicianProfile(uid: string) {
  const snapshot = await adminDb.collection('users').doc(uid).get();

  if (!snapshot.exists) {
    throw new Error('USER_NOT_FOUND');
  }

  const profile = snapshot.data();

  if (profile?.status !== 'active') {
    throw new Error('USER_INACTIVE');
  }

  if (profile.role !== 'technician') {
    throw new Error('TECHNICIAN_ACCESS_REQUIRED');
  }

  return profile;
}

function handleAccessError(error: unknown, res: import('express').Response) {
  if (error instanceof Error) {
    if (error.message === 'USER_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.',
      });
    }

    if (error.message === 'USER_INACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive.',
      });
    }

    if (error.message === 'TECHNICIAN_ACCESS_REQUIRED') {
      return res.status(403).json({
        success: false,
        message: 'Only active technicians can access this endpoint.',
      });
    }
  }

  return null;
}

// GET: Retrieve complaints assigned to the logged-in technician.
router.get('/assigned', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    await getTechnicianProfile(uid);

    const snapshot = await adminDb
      .collection('complaints')
      .where('assignedTechnicianUid', '==', uid)
      .get();

    const sortedDocs = [...snapshot.docs].sort((a, b) => {
      const dateA = a.data().createdAt?.toMillis?.() ?? 0;
      const dateB = b.data().createdAt?.toMillis?.() ?? 0;

      return dateB - dateA;
    });

    const complaints = sortedDocs.map((document) => ({
      complaintId: document.id,
      ...document.data(),
    }));

    return res.status(200).json({
      success: true,
      count: complaints.length,
      complaints,
    });
  } catch (error) {
    const accessError = handleAccessError(error, res);

    if (accessError) return accessError;

    console.error('Technician complaints retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve assigned complaints.',
    });
  }
});

// PUT: Update work status for a complaint assigned to this technician.
router.put('/:complaintId/status', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    await getTechnicianProfile(uid);

    const validation = updateWorkSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid work status or resolution notes.',
        errors: validation.error.flatten(),
      });
    }

    const { status, resolutionNotes } = validation.data;

    if (status === 'resolved' && !resolutionNotes?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Resolution notes are required before completing the work.',
      });
    }

    const complaintRef = adminDb
      .collection('complaints')
      .doc(req.params.complaintId);

    const complaintSnapshot = await complaintRef.get();

    if (!complaintSnapshot.exists) {
      return res.status(404).json({
        success: false,
        message: 'Complaint not found.',
      });
    }

    const complaint = complaintSnapshot.data()!;

    if (complaint.assignedTechnicianUid !== uid) {
      return res.status(403).json({
        success: false,
        message: 'You can only update complaints assigned to you.',
      });
    }

    if (complaint.status === 'resolved') {
      return res.status(400).json({
        success: false,
        message: 'This complaint has already been resolved.',
      });
    }

    if (
      status === 'resolved' &&
      complaint.status !== 'in_progress'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Start the work before marking it as resolved.',
      });
    }

    const now = new Date().toISOString();

    const updateData: Record<string, unknown> = {
      status,
      updatedAt: FieldValue.serverTimestamp(),
      statusUpdatedBy: uid,
      statusUpdatedAt: now,
      statusHistory: FieldValue.arrayUnion({
        status,
        changedBy: uid,
        changedAt: now,
        notes: resolutionNotes?.trim() ?? '',
      }),
    };

    if (status === 'in_progress') {
      updateData.workStartedAt =
        complaint.workStartedAt ?? FieldValue.serverTimestamp();
    }

    if (status === 'resolved') {
      updateData.resolutionNotes = resolutionNotes!.trim();
      updateData.resolvedAt = FieldValue.serverTimestamp();
    }

    await complaintRef.update(updateData);

    return res.status(200).json({
      success: true,
      message:
        status === 'in_progress'
          ? 'Work started successfully.'
          : 'Work marked as resolved successfully.',
      complaintId: complaintRef.id,
      status,
    });
  } catch (error) {
    const accessError = handleAccessError(error, res);

    if (accessError) return accessError;

    console.error('Technician work update failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update complaint work status.',
    });
  }
});

export default router;
