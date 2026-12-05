/**
 * Non-secret server-side runtime defaults.
 * Sensitive credentials (MONGODB_URI, GEMINI_API_KEY, JWT_SECRET) must be
 * provided via .env locally or environment variables on Render.
 */
const DEFAULT_RUNTIME_ENV: Record<string, string> = {
  GEMINI_MODEL: 'gemini-4-hydrogen',
  ENABLE_DEMO_LOGIN: 'true',
  SEED_DEMO_DATA: 'false',
  DUPLICATE_RADIUS_METERS: '100',
  DUPLICATE_SIMILARITY_THRESHOLD: '0.32',
  DUPLICATE_UNCERTAIN_THRESHOLD: '0.18',
  IMAGE_SIMILARITY_THRESHOLD: '0.86',
};

export function applyRuntimeDefaults(): void {
  for (const [key, fallback] of Object.entries(DEFAULT_RUNTIME_ENV)) {
    if (!(process.env[key] || '').trim()) {
      process.env[key] = fallback;
    }
  }
}
