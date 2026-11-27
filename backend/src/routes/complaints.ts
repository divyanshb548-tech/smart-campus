
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { adminDb } from '../config/firebase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

router.use(verifyToken);

// Complaint submission validation.
const createComplaintSchema = z.object({
  title: z.string().trim().min(5).max(150),
  description: z.string().trim().min(10).max(2000),
  category: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid complaint category.'),
  location: z.string().trim().min(3).max(200),
});

// Technician assignment validation.
const assignComplaintSchema = z.object({
  technicianUid: z.string().trim().min(1),
});

// Complaint status update validation.
const updateStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'resolved']),
  resolutionNotes: z.string().trim().max(2000).optional(),
});

// Check the authenticated user's Firestore profile.
async function getUserProfile(uid: string) {
  const snapshot = await adminDb.collection('users').doc(uid).get();

  if (!snapshot.exists) {
    throw new Error('USER_NOT_FOUND');
  }

  const profile = snapshot.data();

  if (profile?.status !== 'active') {
    throw new Error('USER_INACTIVE');
  }

  return profile;
}

// Check that the logged-in user is a coordinator and get their department.
async function getCoordinatorDepartment(uid: string) {
  const profile = await getUserProfile(uid);

  if (profile.role !== 'department_coordinator') {
    throw new Error('COORDINATOR_ACCESS_REQUIRED');
  }

  const departmentId = String(
    profile.departmentId ?? profile.department ?? ''
  );

  if (!departmentId) {
    throw new Error('DEPARTMENT_NOT_ASSIGNED');
  }

  return {
    profile,
    departmentId,
  };
}

// GET: Retrieve active complaint categories.
router.get('/categories', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const profile = await getUserProfile(uid);
    const allowedRoles = ['student', 'teacher', 'complainant'];

    if (!allowedRoles.includes(String(profile.role))) {
      return res.status(403).json({
        success: false,
        message: 'Your account cannot access complaint categories.',
      });
    }

    const snapshot = await adminDb
      .collection('complaintCategories')
      .get();

    const categories = await Promise.all(
      snapshot.docs.map(async (document) => {
        const data = document.data();

        if (data.status !== 'active') {
          return null;
        }

        const departmentId = String(data.departmentId ?? '');

        if (!departmentId) {
          return null;
        }

        const departmentSnapshot = await adminDb
          .collection('departments')
          .doc(departmentId)
          .get();

        if (
          !departmentSnapshot.exists ||
          departmentSnapshot.data()?.status !== 'active'
        ) {
          return null;
        }

        return {
          categoryId: document.id,
          name: String(data.name ?? ''),
          code: String(data.code ?? document.id),
          departmentId,
          departmentName: String(
            departmentSnapshot.data()?.name ?? ''
          ),
        };
      })
    );

    const activeCategories = categories
      .filter((category) => category !== null)
      .sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({
      success: true,
      count: activeCategories.length,
      categories: activeCategories,
    });
  } catch (error) {
    console.error('Complaint category retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve complaint categories.',
    });
  }
});

// POST: Submit a new complaint.
router.post('/', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const validation = createComplaintSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid complaint details.',
        errors: validation.error.flatten(),
      });
    }

    const profile = await getUserProfile(uid);
    const allowedRoles = ['student', 'teacher', 'complainant'];

    if (!allowedRoles.includes(String(profile.role))) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not allowed to submit complaints.',
      });
    }

    const { title, description, location } = validation.data;
    const category = validation.data.category.toLowerCase();

    const categorySnapshot = await adminDb
      .collection('complaintCategories')
      .doc(category)
      .get();

    let departmentId: string | null = null;
    let departmentName: string | null = null;
    let status = 'needs_review';

    if (
      categorySnapshot.exists &&
      categorySnapshot.data()?.status === 'active'
    ) {
      const categoryData = categorySnapshot.data();
      const mappedDepartmentId = String(
        categoryData?.departmentId ?? ''
      );

      if (mappedDepartmentId) {
        const departmentSnapshot = await adminDb
          .collection('departments')
          .doc(mappedDepartmentId)
          .get();

        if (
          departmentSnapshot.exists &&
          departmentSnapshot.data()?.status === 'active'
        ) {
          departmentId = departmentSnapshot.id;
          departmentName = String(
            departmentSnapshot.data()?.name ?? ''
          );
          status = 'pending';
        }
      }
    }

    const complaintRef = adminDb.collection('complaints').doc();

    const complaint = {
      complaintId: complaintRef.id,
      title,
      description,
      category,
      location,

      departmentId,
      departmentName,

      submittedBy: uid,
      submittedByName: String(profile.name ?? ''),
      submittedByEmail: String(profile.email ?? ''),

      status,
      severity: 'unclassified',

      assignedTechnicianUid: null,
      assignedTechnicianName: null,

      resolutionNotes: '',

      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await complaintRef.set(complaint);

    return res.status(201).json({
      success: true,
      message: departmentId
        ? 'Complaint submitted and routed to the appropriate department.'
        : 'Complaint submitted successfully. It requires department review.',
      complaint: {
        ...complaint,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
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
    }

    console.error('Complaint submission failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to submit complaint.',
    });
  }
});

// GET: Retrieve complaints submitted by the logged-in user.
router.get('/my', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    await getUserProfile(uid);

    const snapshot = await adminDb
      .collection('complaints')
      .where('submittedBy', '==', uid)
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
    console.error('User complaint retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve your complaints.',
    });
  }
});

// GET: Retrieve active technicians in the coordinator's department.
router.get('/department/technicians', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { departmentId } = await getCoordinatorDepartment(uid);

    const snapshot = await adminDb
      .collection('users')
      .where('role', '==', 'technician')
      .get();

    const technicians = snapshot.docs
      .filter((document) => {
        const data = document.data();

        const technicianDepartmentId = String(
          data.departmentId ?? data.department ?? ''
        );

        return (
          data.status === 'active' &&
          technicianDepartmentId === departmentId
        );
      })
      .map((document) => {
        const data = document.data();

        return {
          uid: document.id,
          name: String(data.name ?? ''),
          email: String(data.email ?? ''),
          departmentId,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({
      success: true,
      departmentId,
      count: technicians.length,
      technicians,
    });
  } catch (error) {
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

      if (error.message === 'COORDINATOR_ACCESS_REQUIRED') {
        return res.status(403).json({
          success: false,
          message: 'Only Department Coordinators can access technicians.',
        });
      }

      if (error.message === 'DEPARTMENT_NOT_ASSIGNED') {
        return res.status(400).json({
          success: false,
          message: 'No department is assigned to your account.',
        });
      }
    }

    console.error('Department technician retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve department technicians.',
    });
  }
});

// GET: Retrieve complaints belonging to the coordinator's department.
router.get('/department', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const { departmentId } = await getCoordinatorDepartment(uid);

    const snapshot = await adminDb
      .collection('complaints')
      .where('departmentId', '==', departmentId)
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
      departmentId,
      count: complaints.length,
      complaints,
    });
  } catch (error) {
    console.error('Department complaint retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve department complaints.',
    });
  }
});

// PUT: Assign a department complaint to a technician.
router.put('/:complaintId/assign', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const validation = assignComplaintSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid technician.',
        errors: validation.error.flatten(),
      });
    }

    const { departmentId } = await getCoordinatorDepartment(uid);
    const { technicianUid } = validation.data;

    const complaintRef = adminDb
      .collection('complaints')
      .doc(req.params.complaintId);

    const technicianRef = adminDb
      .collection('users')
      .doc(technicianUid);

    const [complaintSnapshot, technicianSnapshot] = await Promise.all([
      complaintRef.get(),
      technicianRef.get(),
    ]);

    if (!complaintSnapshot.exists) {
      return res.status(404).json({
        success: false,
        message: 'Complaint not found.',
      });
    }

    if (!technicianSnapshot.exists) {
      return res.status(404).json({
        success: false,
        message: 'Technician not found.',
      });
    }

    const complaint = complaintSnapshot.data()!;
    const technician = technicianSnapshot.data()!;

    if (String(complaint.departmentId ?? '') !== departmentId) {
      return res.status(403).json({
        success: false,
        message: 'You cannot assign complaints outside your department.',
      });
    }

    if (
      technician.role !== 'technician' ||
      technician.status !== 'active'
    ) {
      return res.status(400).json({
        success: false,
        message: 'The selected account is not an active technician.',
      });
    }

    const technicianDepartmentId = String(
      technician.departmentId ?? technician.department ?? ''
    );

    if (technicianDepartmentId !== departmentId) {
      return res.status(403).json({
        success: false,
        message: 'You can only assign complaints to technicians in your department.',
      });
    }

    if (complaint.status === 'resolved') {
      return res.status(400).json({
        success: false,
        message: 'A resolved complaint cannot be reassigned.',
      });
    }

    const technicianName = String(technician.name ?? '');

    await complaintRef.update({
      assignedTechnicianUid: technicianUid,
      assignedTechnicianName: technicianName,
      assignedAt: FieldValue.serverTimestamp(),
      assignedBy: uid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      success: true,
      message: 'Complaint assigned successfully.',
      assignment: {
        complaintId: complaintRef.id,
        technicianUid,
        technicianName,
      },
    });
  } catch (error) {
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

      if (error.message === 'COORDINATOR_ACCESS_REQUIRED') {
        return res.status(403).json({
          success: false,
          message: 'Only Department Coordinators can assign complaints.',
        });
      }

      if (error.message === 'DEPARTMENT_NOT_ASSIGNED') {
        return res.status(400).json({
          success: false,
          message: 'No department is assigned to your account.',
        });
      }
    }

    console.error('Complaint assignment failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to assign complaint.',
    });
  }
});

// PUT: Update the status of a department complaint.
router.put('/:complaintId/status', async (req, res) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const validation = updateStatusSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid complaint status or resolution notes.',
        errors: validation.error.flatten(),
      });
    }

    const { departmentId } = await getCoordinatorDepartment(uid);
    const { status, resolutionNotes } = validation.data;

    if (status === 'resolved' && !resolutionNotes?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide resolution notes before resolving a complaint.',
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

    if (String(complaint.departmentId ?? '') !== departmentId) {
      return res.status(403).json({
        success: false,
        message: 'You cannot update complaints outside your department.',
      });
    }

    if (complaint.status === 'resolved' && status !== 'resolved') {
      return res.status(400).json({
        success: false,
        message: 'A resolved complaint cannot be reopened through this action.',
      });
    }

    const updateData: Record<string, unknown> = {
      status,
      updatedAt: FieldValue.serverTimestamp(),
      statusUpdatedBy: uid,
      statusUpdatedAt: new Date().toISOString(),
      statusHistory: FieldValue.arrayUnion({
        status,
        changedBy: uid,
        changedAt: new Date().toISOString(),
        notes: resolutionNotes?.trim() ?? '',
      }),
    };

    if (status === 'resolved') {
      updateData.resolutionNotes = resolutionNotes!.trim();
      updateData.resolvedAt = FieldValue.serverTimestamp();
    } else if (resolutionNotes !== undefined) {
      updateData.resolutionNotes = resolutionNotes.trim();
    }

    await complaintRef.update(updateData);

    return res.status(200).json({
      success: true,
      message: 'Complaint status updated successfully.',
      complaintId: complaintRef.id,
      status,
    });
  } catch (error) {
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

      if (error.message === 'COORDINATOR_ACCESS_REQUIRED') {
        return res.status(403).json({
          success: false,
          message: 'Only Department Coordinators can update complaint status.',
        });
      }

      if (error.message === 'DEPARTMENT_NOT_ASSIGNED') {
        return res.status(400).json({
          success: false,
          message: 'No department is assigned to your account.',
        });
      }
    }

    console.error('Complaint status update failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update complaint status.',
    });
  }
});

export default router;
