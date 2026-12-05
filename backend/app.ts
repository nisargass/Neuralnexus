import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import { isUsingMongo } from './config/db.ts';
import adminRoutes from './routes/adminRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import { dashboardRouter, notificationRouter } from './routes/dashboardRoutes.ts';
import incidentRoutes from './routes/incidentRoutes.ts';
import reportRoutes from './routes/reportRoutes.ts';
import { isCloudinaryConfigured, LOCAL_UPLOADS_DIR } from './services/cloudinary.ts';

export function createApiApp(): express.Express {
  const app = express();

  const allowedOrigins = new Set(
    [
      process.env.FRONTEND_URL,
      process.env.APP_URL,
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
    ]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().replace(/\/+$/, ''))
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin requests (no Origin header) or configured frontend origins
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/+$/, '');
        if (
          allowedOrigins.has(normalized) ||
          normalized.endsWith('.vercel.app') ||
          normalized.endsWith('.run.app') ||
          normalized.endsWith('.onrender.com')
        ) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS policy`));
      },
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Serve local-dev uploaded photographs safely
  if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
    fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR, { fallthrough: true }));

  // Health check endpoint for Render / monitoring
  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(
      (process.env.GEMINI_API_KEY || '').trim() &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      service: 'ecotrack-ai-backend',
      timestamp: new Date().toISOString(),
      storageMode: isUsingMongo() ? 'mongodb' : 'local-dev-store',
      imageStorage: isCloudinaryConfigured() ? 'cloudinary' : 'local-dev-uploads',
      aiServiceUrl: process.env.AI_SERVICE_URL || null,
      geminiConfigured,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/dashboard', dashboardRouter);

  // Centralized error handler (including Multer file size / MIME errors)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const message = err?.message || 'Unexpected server error.';
    if (message.includes('File too large')) {
      res.status(413).json({ error: 'Uploaded image exceeds the 8MB maximum file size.' });
      return;
    }
    if (message.includes('Only JPEG, PNG')) {
      res.status(400).json({ error: message });
      return;
    }
    if (message.includes('CORS')) {
      res.status(403).json({ error: message });
      return;
    }
    console.error('[EcoTrack API Error]', err);
    res.status(500).json({ error: message });
  });

  return app;
}
