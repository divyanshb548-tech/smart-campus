
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import './config/supabase.js';
import './config/firebase.js';

import usersRouter from './routes/users.js';
import adminUsersRouter from './routes/adminUsers.js';
import departmentsRouter from './routes/departments.js';
import complaintsRouter from './routes/complaints.js';
import complaintImagesRouter from './routes/complaintImages.js';
import adminComplaintCategoriesRouter from './routes/adminComplaintCategories.js';
import technicianRouter from './routes/technician.js';

const app = express();
const port = Number(process.env.PORT ?? 5000);

// Security middleware.
app.use(helmet());

// Allowed frontend origins.
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://172.16.32.68:5173',
  'http://172.16.32.68:5174',
  'http://192.168.43.210:5173',
  'http://172.16.34.177:5173',
  'http://172.16.7.84:5173',
]);

// Add additional frontend origins from environment variables.
if (process.env.FRONTEND_ORIGIN) {
  process.env.FRONTEND_ORIGIN.split(',').forEach((origin) => {
    allowedOrigins.add(origin.trim());
  });
}

// CORS configuration.
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        console.error(`Blocked by CORS: ${origin}`);
        callback(new Error(`Origin not allowed by CORS: ${origin}`));
      }
    },
  })
);

// Parse incoming JSON requests.
app.use(express.json({ limit: '1mb' }));

// Health check API.
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'smart-campus-api',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

// API routes.
app.use('/api/users', usersRouter);
app.use('/api/admin/users', adminUsersRouter);
app.use('/api/admin/departments', departmentsRouter);

// Complaint routes.
app.use('/api/complaints', complaintsRouter);
app.use('/api/complaints', complaintImagesRouter);

app.use(
  '/api/admin/complaint-categories',
  adminComplaintCategoriesRouter
);

app.use('/api/technician', technicianRouter);

// Handle undefined API routes.
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API route not found',
  });
});

// Global error handler.
app.use(
  (
    error: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('Server error:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
);

// Start server.
app.listen(port, '0.0.0.0', () => {
  console.log(
    `Smart Campus API running at http://localhost:${port}`
  );
});
