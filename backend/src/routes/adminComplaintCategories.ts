
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { adminDb } from '../config/firebase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Category code can contain only letters, numbers, hyphens and underscores.'
    ),
  departmentId: z.string().trim().min(1),
});

router.use(verifyToken);

// Verify active administrator.
router.use(async (req, res, next) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const snapshot = await adminDb.collection('users').doc(uid).get();

    if (
      !snapshot.exists ||
      snapshot.data()?.role !== 'admin' ||
      snapshot.data()?.status !== 'active'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only active administrators can manage complaint categories.',
      });
    }

    next();
  } catch (error) {
    console.error('Category authorization failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify administrator permissions.',
    });
  }
});

// GET: Retrieve all complaint categories.
router.get('/', async (_req, res) => {
  try {
    const snapshot = await adminDb
      .collection('complaintCategories')
      .get();

    const categories = snapshot.docs.map((document) => {
      const data = document.data();

      return {
        id: document.id,
        name: String(data.name ?? ''),
        code: String(data.code ?? document.id),
        departmentId: String(data.departmentId ?? ''),
        departmentName: String(data.departmentName ?? ''),
        status: String(data.status ?? 'active'),
      };
    });

    categories.sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error('Category retrieval failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve complaint categories.',
    });
  }
});

// POST: Create a complaint category and map it to a department.
router.post('/', async (req, res) => {
  try {
    const validation = categorySchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid complaint category details.',
        errors: validation.error.flatten(),
      });
    }

    const { name, departmentId } = validation.data;
    const code = validation.data.code.toLowerCase();

    const departmentRef = adminDb
      .collection('departments')
      .doc(departmentId.toLowerCase());

    const departmentSnapshot = await departmentRef.get();

    if (
      !departmentSnapshot.exists ||
      departmentSnapshot.data()?.status !== 'active'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Selected department does not exist or is inactive.',
      });
    }

    const departmentName = String(
      departmentSnapshot.data()?.name ?? ''
    );

    const categoryRef = adminDb
      .collection('complaintCategories')
      .doc(code);

    const category = {
      name,
      code,
      departmentId: departmentRef.id,
      departmentName,
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: req.firebaseUser!.uid,
    };

    await categoryRef.create(category);

    return res.status(201).json({
      success: true,
      message: 'Complaint category created successfully.',
      category: {
        id: code,
        name,
        code,
        departmentId: departmentRef.id,
        departmentName,
        status: 'active',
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
        message: 'A category with this code already exists.',
      });
    }

    console.error('Category creation failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to create complaint category.',
    });
  }
});

// PUT: Change the department assigned to a category.
router.put('/:categoryId', async (req, res) => {
  try {
    const validation = z.object({
      departmentId: z.string().trim().min(1),
    }).safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'A valid department ID is required.',
      });
    }

    const categoryId = req.params.categoryId.toLowerCase();
    const departmentId = validation.data.departmentId.toLowerCase();

    const categoryRef = adminDb
      .collection('complaintCategories')
      .doc(categoryId);

    const departmentRef = adminDb
      .collection('departments')
      .doc(departmentId);

    const [categorySnapshot, departmentSnapshot] = await Promise.all([
      categoryRef.get(),
      departmentRef.get(),
    ]);

    if (!categorySnapshot.exists) {
      return res.status(404).json({
        success: false,
        message: 'Complaint category not found.',
      });
    }

    if (
      !departmentSnapshot.exists ||
      departmentSnapshot.data()?.status !== 'active'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Selected department does not exist or is inactive.',
      });
    }

    const departmentName = String(
      departmentSnapshot.data()?.name ?? ''
    );

    await categoryRef.update({
      departmentId: departmentRef.id,
      departmentName,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      success: true,
      message: 'Complaint category mapping updated successfully.',
    });
  } catch (error) {
    console.error('Category mapping update failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update complaint category mapping.',
    });
  }
});

export default router;
