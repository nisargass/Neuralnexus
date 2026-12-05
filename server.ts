import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './backend/app.ts';
import { connectDatabase } from './backend/config/db.ts';
import { applyRuntimeDefaults } from './backend/config/defaults.ts';
import { seedDemoDataIfEmpty } from './backend/seed.ts';
import { ensureInitialOffices } from './backend/services/officeAssignment.ts';

applyRuntimeDefaults();

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const dbStatus = await connectDatabase();
  await ensureInitialOffices();

  // Keep synthetic/demo incidents strictly behind explicit seed mode (never auto-displayed in clean production)
  if (process.env.SEED_DEMO_DATA === 'true') {
    await seedDemoDataIfEmpty();
  }

  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[EcoTrack AI] Full-stack server running on http://0.0.0.0:${PORT} (storage: ${dbStatus.mode})`
    );
  });
}

startServer().catch((err) => {
  console.error('[EcoTrack AI] Server failed to start:', err);
  process.exit(1);
});
