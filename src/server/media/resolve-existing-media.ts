import fs from 'fs';
import path from 'path';

/**
 * Checks whether a local `/images/...` or `/uploads/...` URL actually exists on disk
 * (either in `public/` or in `UPLOAD_DIR`).
 * Used on the server to avoid returning 404 slug-guessed URLs as primary image sources.
 */
export function localMediaFileExists(publicUrl: string | null | undefined): boolean {
  if (!publicUrl || typeof publicUrl !== 'string') return false;
  const clean = publicUrl.split('?')[0].trim();
  if (!clean.startsWith('/')) return false;

  const relative = clean.replace(/^\/+/, '');
  const publicCandidate = path.resolve(/*turbopackIgnore: true*/ process.cwd(), 'public', relative);
  const publicBase = path.resolve(/*turbopackIgnore: true*/ process.cwd(), 'public');
  if (publicCandidate.startsWith(publicBase + path.sep) && fs.existsSync(/*turbopackIgnore: true*/ publicCandidate)) {
    return true;
  }

  if (relative.startsWith('uploads/')) {
    const uploadRel = relative.replace(/^uploads\//, '');
    const uploadBaseRaw = process.env.UPLOAD_DIR || 'uploads';
    const uploadBase = path.isAbsolute(uploadBaseRaw)
      ? path.normalize(uploadBaseRaw)
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), uploadBaseRaw);
    const uploadCandidate = path.resolve(uploadBase, uploadRel);
    if (uploadCandidate.startsWith(uploadBase + path.sep) && fs.existsSync(/*turbopackIgnore: true*/ uploadCandidate)) {
      return true;
    }
  }

  return false;
}

/**
 * Resolves a valid slug-based fallback image if it actually exists on disk,
 * otherwise returns the provided default image path.
 */
export function resolveExistingSlugFallback(
  candidates: Array<string | null | undefined>,
  defaultFallback: string
): string {
  for (const candidate of candidates) {
    if (candidate && localMediaFileExists(candidate)) {
      return candidate;
    }
  }
  return defaultFallback;
}
