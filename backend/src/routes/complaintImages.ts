
import {
  Router,
  type RequestHandler,
  type Response,
} from 'express';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';

import { adminDb } from '../config/firebase.js';
import { supabase } from '../config/supabase.js';
import { verifyToken } from '../middleware/verifyToken.js';

const router = Router();

const BUCKET_NAME = 'campus-files';
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const SIGNED_URL_EXPIRY = 3600;

const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      callback(
        new Error('Only JPEG, PNG and WEBP images are allowed.')
      );
      return;
    }

    callback(null, true);
  },
});

router.use(verifyToken);

// Get and validate the user's Firestore profile.
async function getProfile(uid: string) {
  const snapshot = await adminDb
    .collection('users')
    .doc(uid)
    .get();

  if (!snapshot.exists) {
    throw new Error('USER_NOT_FOUND');
  }

  const profile = snapshot.data();

  if (profile?.status !== 'active') {
    throw new Error('USER_INACTIVE');
  }

  return profile;
}

// Normalize department identifiers for comparison.
function normalizeDepartment(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

// Verify complaint access for students, coordinators and assigned technicians.
async function authorizeComplaint(
  complaintId: string,
  uid: string
) {
  const complaintRef = adminDb
    .collection('complaints')
    .doc(complaintId);

  const snapshot = await complaintRef.get();

  if (!snapshot.exists) {
    throw new Error('COMPLAINT_NOT_FOUND');
  }

  const complaint = snapshot.data();

  if (!complaint) {
    throw new Error('COMPLAINT_NOT_FOUND');
  }

  const profile = await getProfile(uid);

  const role = String(profile.role ?? '')
    .trim()
    .toLowerCase();

  // Student who submitted the complaint.
  const isOwner = complaint.submittedBy === uid;

  // Department coordinator assigned to the complaint's department.
  const userDepartment = normalizeDepartment(
    profile.departmentId ?? profile.department
  );

  const complaintDepartment = normalizeDepartment(
    complaint.departmentId ?? complaint.department
  );

  const isCoordinator =
    ['department_coordinator', 'coordinator'].includes(role) &&
    userDepartment !== '' &&
    userDepartment === complaintDepartment;

  // Technician specifically assigned to this complaint.
  const isAssignedTechnician =
    complaint.assignedTechnicianUid === uid;

  if (!isOwner && !isCoordinator && !isAssignedTechnician) {
    throw new Error('ACCESS_DENIED');
  }

  return {
    complaintRef,
    complaint,
  };
}

// Handle known authorization errors.
function sendRouteError(
  res: Response,
  error: unknown,
  operation: string
): void {
  if (error instanceof Error) {
    switch (error.message) {
      case 'USER_NOT_FOUND':
        res.status(404).json({
          success: false,
          message: 'User profile not found.',
        });
        return;

      case 'USER_INACTIVE':
        res.status(403).json({
          success: false,
          message: 'Your account is inactive.',
        });
        return;

      case 'COMPLAINT_NOT_FOUND':
        res.status(404).json({
          success: false,
          message: 'Complaint not found.',
        });
        return;

      case 'ACCESS_DENIED':
        res.status(403).json({
          success: false,
          message: 'You cannot access this complaint.',
        });
        return;
    }
  }

  console.error(`${operation} failed:`, error);

  res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred.',
  });
}

// Handle Multer upload errors separately.
const handleImageUpload: RequestHandler = (
  req,
  res,
  next
): void => {
  upload.single('image')(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        const message =
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Image size must not exceed 5 MB.'
            : 'Unable to process the uploaded image.';

        res.status(400).json({
          success: false,
          message,
        });
        return;
      }

      res.status(400).json({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Invalid image upload.',
      });
      return;
    }

    next();
  });
};

// POST: Upload one image against an existing complaint.
const uploadImageHandler: RequestHandler = async (
  req,
  res
): Promise<void> => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
      return;
    }

    const file = req.file;

    if (!file) {
      res.status(400).json({
        success: false,
        message: 'Please select an image.',
      });
      return;
    }

    const complaintId = req.params.complaintId;

    const { complaintRef } = await authorizeComplaint(
      complaintId,
      uid
    );

    const extensionByMimeType: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };

    const extension = extensionByMimeType[file.mimetype];

    if (!extension) {
      res.status(400).json({
        success: false,
        message: 'Unsupported image format.',
      });
      return;
    }

    const storagePath =
      `${complaintId}/${randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (uploadError) {
      console.error('Supabase upload error:', uploadError);

      res.status(500).json({
        success: false,
        message: 'Unable to upload the image.',
      });
      return;
    }

    const imageRecord = {
      path: storagePath,
      contentType: file.mimetype,
      size: file.size,
      uploadedBy: uid,
      uploadedAt: new Date().toISOString(),
    };

    try {
      await complaintRef.update({
        images: FieldValue.arrayUnion(imageRecord),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } catch (firestoreError) {
      const { error: cleanupError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([storagePath]);

      if (cleanupError) {
        console.error('Image cleanup failed:', cleanupError);
      }

      throw firestoreError;
    }

    const { data: signedData, error: signedError } =
      await supabase.storage
        .from(BUCKET_NAME)
        .createSignedUrl(storagePath, SIGNED_URL_EXPIRY);

    if (signedError) {
      console.error('Signed URL error:', signedError);
    }

    res.status(201).json({
      success: true,
      message: 'Image uploaded successfully.',
      image: {
        ...imageRecord,
        signedUrl: signedData?.signedUrl ?? null,
      },
    });
  } catch (error) {
    sendRouteError(res, error, 'Complaint image upload');
  }
};

router.post(
  '/:complaintId/images',
  handleImageUpload,
  uploadImageHandler
);

// GET: Generate temporary viewing URLs for complaint images.
const getComplaintImagesHandler: RequestHandler = async (
  req,
  res
): Promise<void> => {
  try {
    const uid = req.firebaseUser?.uid;

    if (!uid) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
      return;
    }

    const { complaint } = await authorizeComplaint(
      req.params.complaintId,
      uid
    );

    const images = Array.isArray(complaint.images)
      ? complaint.images
      : [];

    const results = await Promise.all(
      images.map(
        async (image: {
          path?: string;
          contentType?: string;
          uploadedAt?: string;
        }) => {
          if (!image.path) {
            return null;
          }

          const { data, error } = await supabase.storage
            .from(BUCKET_NAME)
            .createSignedUrl(
              image.path,
              SIGNED_URL_EXPIRY
            );

          if (error || !data?.signedUrl) {
            console.error(
              'Image URL generation failed:',
              error
            );
            return null;
          }

          return {
            path: image.path,
            contentType: image.contentType ?? '',
            uploadedAt: image.uploadedAt ?? '',
            signedUrl: data.signedUrl,
          };
        }
      )
    );

    const validImages = results.filter(
      (image) => image !== null
    );

    res.status(200).json({
      success: true,
      count: validImages.length,
      images: validImages,
    });
  } catch (error) {
    sendRouteError(res, error, 'Complaint image retrieval');
  }
};

router.get(
  '/:complaintId/images',
  getComplaintImagesHandler
);

export default router;
