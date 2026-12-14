import { cpSync } from 'node:fs';

// Serve catalog images from Vercel's CDN; the backend keeps the originals
// in its bundle to validate product image selections.
cpSync(new URL('../seed/images/', import.meta.url), new URL('../frontend/dist/images/', import.meta.url), {
  recursive: true,
});
