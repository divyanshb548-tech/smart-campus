
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { adminDb } from '../config/firebase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

interface DepartmentRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  status: string;
  coordinatorUid: string | null;
  coordinatorName: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy?: string;
}

const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Department code can contain only letters, numbers, hyphens and underscores.'
    ),
  description: z.string().trim().max(500).optional().default(''),
});

const assignCoordinatorSchema = z.object({
  coordinatorUid: z.string().trim().min(1),
});

router.use(verifyToken);

// Verify that the requesting user is an active administrator.
router.use(async (req, res, next) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const adminSnapshot = await adminDb.collection('users').doc(uid).get();

    if (!adminSnapshot.exists) {
      return res.status(403).json({
        success: false,
        message: 'Administrator profile not found.',
      });
    }

    const adminProfile = adminSnapshot.data();

    if (
      adminProfile?.role !== 'admin' ||
      adminProfile?.status !== 'active'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only active administrators can manage departments.',
      });
    }

    next();
  } catch (error) {
    console.error('Department authorization failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify administrator permissions.',
    });
  }
});

// GET: Retrieve all departments.
router.get('/', async (_req, res) => {
  try {
    const snapshot = await adminDb.collection('departments').get();

    const departments: DepartmentRecord[] = snapshot.docs.map((document) => {
      const data = document.data();

      return {
        id: document.id,
        name: String(data.name ?? ''),
        code: String(data.code ?? document.id),
        description: String(data.description ?? ''),
        status: String(data.status ?? 'active'),
        coordinatorUid: data.coordinatorUid ?? null,
        coordinatorName: data.coordinatorName ?? null,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        createdBy: data.createdBy ? String(data.createdBy) : undefined,
      };
    });

    departments.sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({
      success: true,
      count: departments.length,
      departments,
    });
  } catch (error) {
    console.error('Department retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve departments.',
    });
  }
});

// GET: Retrieve all active Department Coordinators.
router.get('/coordinators', async (_req, res) => {
  try {
    const snapshot = await adminDb
      .collection('users')
      .where('role', '==', 'department_coordinator')
      .where('status', '==', 'active')
      .get();

    const coordinators = snapshot.docs.map((document) => {
      const data = document.data();

      return {
        uid: document.id,
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        department: String(data.department ?? ''),
      };
    });

    coordinators.sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({
      success: true,
      count: coordinators.length,
      coordinators,
    });
  } catch (error) {
    console.error('Coordinator retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve coordinators.',
    });
  }
});

// POST: Create a department.
router.post('/', async (req, res) => {
  try {
    const validation = createDepartmentSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid department details.',
        errors: validation.error.flatten(),
      });
    }

    const { name, description } = validation.data;
    const code = validation.data.code.toLowerCase();

    const departmentRef = adminDb.collection('departments').doc(code);

    const department = {
      name,
      code,
      description,
      status: 'active',
      coordinatorUid: null,
      coordinatorName: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: req.firebaseUser!.uid,
    };

    await departmentRef.create(department);

    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department: {
        id: code,
        name,
        code,
        description,
        status: 'active',
        coordinatorUid: null,
        coordinatorName: null,
      },
    });
  } catch (error) {
    const firebaseError = error as { code?: number | string };

    if (
      firebaseError.code === 6 ||
      firebaseError.code === 'already-exists'
    ) {
      return res.status(409).json({
        success: false,
        message: 'A department with this code already exists.',
      });
    }

    console.error('Department creation failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to create department.',
    });
  }
});

// PUT: Assign a coordinator to a department.
router.put('/:departmentId/coordinator', async (req, res) => {
  try {
    const validation = assignCoordinatorSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'A valid coordinator UID is required.',
        errors: validation.error.flatten(),
      });
    }

    const { coordinatorUid } = validation.data;
    const departmentId = req.params.departmentId.toLowerCase();

    const departmentRef = adminDb
      .collection('departments')
      .doc(departmentId);

    const coordinatorRef = adminDb
      .collection('users')
      .doc(coordinatorUid);

    await adminDb.runTransaction(async (transaction) => {
      const departmentSnapshot = await transaction.get(departmentRef);
      const coordinatorSnapshot = await transaction.get(coordinatorRef);

      if (!departmentSnapshot.exists) {
        throw new Error('DEPARTMENT_NOT_FOUND');
      }

      if (!coordinatorSnapshot.exists) {
        throw new Error('COORDINATOR_NOT_FOUND');
      }

      const coordinator = coordinatorSnapshot.data();

      if (
        coordinator?.role !== 'department_coordinator' ||
        coordinator?.status !== 'active'
      ) {
        throw new Error('INVALID_COORDINATOR');
      }

      const coordinatorName = String(coordinator.name ?? '');

      // Find any previous department assignment for this coordinator.
      const previousAssignmentsQuery = adminDb
        .collection('departments')
        .where('coordinatorUid', '==', coordinatorUid);

      const previousAssignments = await transaction.get(
        previousAssignmentsQuery
      );

      // Remove the coordinator from their previous department, if any.
      previousAssignments.docs.forEach((document) => {
        if (document.id !== departmentId) {
          transaction.update(document.ref, {
            coordinatorUid: null,
            coordinatorName: null,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      });

      // Update the selected department.
      transaction.update(departmentRef, {
        coordinatorUid,
        coordinatorName,
        updatedAt: FieldValue.serverTimestamp(),
      });

      // Keep the coordinator's profile connected to the department.
      transaction.update(coordinatorRef, {
        department: departmentId,
        departmentId,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    return res.status(200).json({
      success: true,
      message: 'Coordinator assigned successfully.',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'DEPARTMENT_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'Department not found.',
        });
      }

      if (error.message === 'COORDINATOR_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'Coordinator account not found.',
        });
      }

      if (error.message === 'INVALID_COORDINATOR') {
        return res.status(400).json({
          success: false,
          message: 'The selected user is not an active Department Coordinator.',
        });
      }
    }

    console.error('Coordinator assignment failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to assign coordinator.',
    });
  }
});

export default router;
