
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { adminAuth, adminDb } from '../config/firebase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  role: z.enum([
    'admin',
    'department_coordinator',
    'technician',
  ]),
  department: z.string().trim().min(2).max(100),
});

// Every endpoint in this router requires authentication.
router.use(verifyToken);

// Only existing active admins can manage internal accounts.
router.use(async (req, res, next) => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const adminSnapshot = await adminDb
      .collection('users')
      .doc(uid)
      .get();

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
        message: 'Only active administrators can manage accounts.',
      });
    }

    next();
  } catch (error) {
    console.error('Admin authorization failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify administrator permissions.',
    });
  }
});

// Create an internal team account.
router.post('/', async (req, res) => {
  let createdUid: string | null = null;

  try {
    const validation = createUserSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account details.',
        errors: validation.error.flatten(),
      });
    }

    const { name, email, password, role, department } =
      validation.data;

    const createdUser = await adminAuth.createUser({
      email,
      password,
      displayName: name,
      emailVerified: false,
      disabled: false,
    });

    createdUid = createdUser.uid;

    const profile = {
      name,
      email,
      role,
      department,
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      createdBy: req.firebaseUser!.uid,
    };

    await adminDb
      .collection('users')
      .doc(createdUser.uid)
      .create(profile);

    return res.status(201).json({
      success: true,
      message: 'Internal team account created successfully.',
      user: {
        uid: createdUser.uid,
        name,
        email,
        role,
        department,
        status: 'active',
      },
    });

  } catch (error: unknown) {
    // Roll back Firebase Authentication if Firestore creation fails.
    if (createdUid) {
      try {
        await adminAuth.deleteUser(createdUid);
      } catch (rollbackError) {
        console.error('Account rollback failed:', rollbackError);
      }
    }

    const firebaseError = error as {
      code?: string;
      message?: string;
    };

    if (firebaseError.code === 'auth/email-already-exists') {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    console.error('Internal account creation failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to create the internal team account.',
    });
  }
});

export default router;
