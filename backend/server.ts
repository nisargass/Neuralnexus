import 'dotenv/config';
import { createApiApp } from './app.ts';
import { connectDatabase } from './config/db.ts';
import { applyRuntimeDefaults } from './config/defaults.ts';
import { seedDemoDataIfEmpty } from './seed.ts';
import { ensureInitialOffices } from './services/officeAssignment.ts';

applyRuntimeDefaults();

const PORT = Number(process.env.BACKEND_PORT || process.env.PORT || 5000);

async function startStandaloneBackend() {
  const dbStatus = await connectDatabase();
  await ensureInitialOffices();

  if (process.env.SEED_DEMO_DATA === 'true') {
    await seedDemoDataIfEmpty();
  }

  const app = createApiApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[EcoTrack Backend] Listening on http://0.0.0.0:${PORT} (storage: ${dbStatus.mode})`
    );
  });
}

startStandaloneBackend().catch((err) => {
  console.error('[EcoTrack Backend] Fatal startup error:', err);
  process.exit(1);
});
