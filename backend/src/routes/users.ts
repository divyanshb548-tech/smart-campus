
import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';

import { adminDb } from '../config/firebase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

const INSTITUTIONAL_DOMAIN = '@jecrcu.edu.in';

const STAFF_ROLES = [
  'admin',
  'department_coordinator',
  'technician',
];

const ORDINARY_ROLES = [
  'student',
  'teacher',
  'complainant',
];

router.post('/me', verifyToken, async (req, res) => {
  try {
    const firebaseUser = req.firebaseUser;

    if (!firebaseUser) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const uid = firebaseUser.uid;
    const email = firebaseUser.email?.toLowerCase();

    if (!email) {
      return res.status(403).json({
        success: false,
        message: 'A valid email address is required.',
      });
    }

    const userRef = adminDb.collection('users').doc(uid);

    const result = await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(userRef);

      // FIRST: Check whether this user already has a profile.
      if (snapshot.exists) {
        const profile = snapshot.data()!;

        if (profile.status !== 'active') {
          throw new Error('ACCOUNT_INACTIVE');
        }

        const role = String(profile.role || '').toLowerCase();
        const profileEmail = String(profile.email || '').toLowerCase();

        // Ensure the Firebase account matches the stored profile.
        if (profileEmail !== email) {
          throw new Error('PROFILE_EMAIL_MISMATCH');
        }

        // Existing internal team members can use either
        // email/password or Google authentication.
        if (STAFF_ROLES.includes(role)) {
          return {
            created: false,
            profile,
          };
        }

        // Ordinary users must use verified JECRC Google accounts.
        if (
          !ORDINARY_ROLES.includes(role) ||
          !email.endsWith(INSTITUTIONAL_DOMAIN) ||
          firebaseUser.email_verified !== true ||
          firebaseUser.firebase?.sign_in_provider !== 'google.com'
        ) {
          throw new Error('INSTITUTIONAL_GOOGLE_LOGIN_REQUIRED');
        }

        return {
          created: false,
          profile,
        };
      }

      // SECOND: Only new users can receive automatic profiles.
      // They must use a verified JECRC Google account.
      if (
        !email.endsWith(INSTITUTIONAL_DOMAIN) ||
        firebaseUser.email_verified !== true ||
        firebaseUser.firebase?.sign_in_provider !== 'google.com'
      ) {
        throw new Error('INSTITUTIONAL_GOOGLE_LOGIN_REQUIRED');
      }

      const newProfile = {
        name: firebaseUser.name || email.split('@')[0],
        email,
        role: 'complainant',
        department: '',
        status: 'active',
        createdAt: FieldValue.serverTimestamp(),
      };

      transaction.create(userRef, newProfile);

      return {
        created: true,
        profile: newProfile,
      };
    });

    return res.status(result.created ? 201 : 200).json({
      success: true,
      message: result.created
        ? 'User profile created successfully.'
        : 'User profile retrieved successfully.',
      created: result.created,
      profile: result.profile,
    });

  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'ACCOUNT_INACTIVE') {
        return res.status(403).json({
          success: false,
          message: 'Your account is inactive. Contact the administrator.',
        });
      }

      if (error.message === 'PROFILE_EMAIL_MISMATCH') {
        return res.status(403).json({
          success: false,
          message: 'Your login email does not match your assigned account.',
        });
      }

      if (error.message === 'INSTITUTIONAL_GOOGLE_LOGIN_REQUIRED') {
        return res.status(403).json({
          success: false,
          message: 'Use your verified JECRC Google account to access this service.',
        });
      }
    }

    console.error('User profile API failed:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to create or retrieve your user profile.',
    });
  }
});

export default router;
