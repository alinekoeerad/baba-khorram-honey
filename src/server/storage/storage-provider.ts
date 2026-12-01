/**
 * Storage Provider Abstraction (Phase 3, Task 1)
 * Decouples file persistence from callers, supporting LocalDiskStorage now
 * and allowing drop-in S3-compatible providers later without touching callers.
 * Implements strict path-traversal prevention.
 */

import fs from 'fs';
import path from 'path';

export interface SavedFileResult {
  key: string;
  url: string;
  bytes: number;
}

export interface StorageProvider {
  save(buffer: Buffer, key: string, contentType: string): Promise<SavedFileResult>;
  delete(key: string): Promise<boolean>;
  exists(key: string): Promise<boolean>;
  getBuffer(key: string): Promise<Buffer>;
  getPublicUrl(key: string): string;
}

export function resolveUploadBaseDir(baseDir?: string): string {
  const targetDir = (baseDir || process.env.UPLOAD_DIR || 'uploads').trim();
  return path.isAbsolute(targetDir)
    ? path.normalize(targetDir)
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), targetDir);
}

export class LocalDiskStorage implements StorageProvider {
  private baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = resolveUploadBaseDir(baseDir);
    this.ensureDirectory();
  }

  private ensureDirectory(): void {
    if (!fs.existsSync(this.baseDir)) {
      try {
        fs.mkdirSync(this.baseDir, { recursive: true });
      } catch (err: any) {
        if (err?.code === 'EACCES' || err?.code === 'EPERM' || err?.code === 'EROFS') {
          throw new Error(
            `عدم دسترسی نوشتن در پوشه آپلود (${this.baseDir}). لطفاً دسترسی پوشه یا مقدار UPLOAD_DIR را بررسی کنید.`
          );
        }
        throw err;
      }
    }
  }

  /**
   * Resolves key to absolute path and prevents path-traversal attacks.
   */
  public resolveSafePath(key: string): string {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    const cleanKey = normalized.replace(/^[\/\\]+/, '');
    const fullPath = path.resolve(this.baseDir, cleanKey);

    // Strictly ensure resolved path resides inside baseDir
    if (fullPath !== this.baseDir && !fullPath.startsWith(this.baseDir + path.sep)) {
      throw new Error(`Path traversal security violation: ${key}`);
    }

    return fullPath;
  }

  async save(buffer: Buffer, key: string, _contentType: string): Promise<SavedFileResult> {
    this.ensureDirectory();
    const filePath = this.resolveSafePath(key);
    const parentDir = path.dirname(filePath);
    if (!fs.existsSync(parentDir)) {
      await fs.promises.mkdir(parentDir, { recursive: true });
    }
    await fs.promises.writeFile(filePath, buffer);
    return {
      key: key.replace(/\\/g, '/').replace(/^\/+/, ''),
      url: this.getPublicUrl(key),
      bytes: buffer.length,
    };
  }

  async delete(key: string): Promise<boolean> {
    try {
      const filePath = this.resolveSafePath(key);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const filePath = this.resolveSafePath(key);
      return fs.existsSync(filePath);
    } catch {
      return false;
    }
  }

  async getBuffer(key: string): Promise<Buffer> {
    const filePath = this.resolveSafePath(key);
    return await fs.promises.readFile(filePath);
  }

  getPublicUrl(key: string): string {
    const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '');
    const encodedSegments = normalized.split('/').map(encodeURIComponent).join('/');
    return `/uploads/${encodedSegments}`;
  }
}

// Singleton storage provider instance
let storageProviderInstance: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (!storageProviderInstance) {
    const providerType = process.env.STORAGE_PROVIDER || 'local';
    if (providerType === 's3') {
      // S3 provider placeholder (can be implemented in future without altering callers)
      throw new Error('S3 storage provider is reserved for future cloud deployment.');
    }
    storageProviderInstance = new LocalDiskStorage();
  }
  return storageProviderInstance;
}
