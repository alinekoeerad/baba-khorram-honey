import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createRequire } from 'module';

export interface UserRecord {
  id: string;
  name: string | null;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: 'ADMIN';
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
  user?: UserRecord;
}

export interface AccountRecord {
  id: string;
  userId: string;
  accountId: string;
  providerId: string;
  password?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MediaAssetRecord {
  id: string;
  storageKey: string;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
  variants: any;
  alt: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  url?: string;
}

export interface AuditLogRecord {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface SlugRedirectRecord {
  id: string;
  entityType: 'PRODUCT' | 'RECIPE';
  oldSlug: string;
  targetId: string;
  createdAt: Date;
}

export interface OrderRecord {
  id: string;
  code: string;
  customerName: string;
  customerMobile: string;
  customerCity?: string | null;
  customerAddress?: string | null;
  customerNotes?: string | null;
  preferredContact?: string | null;
  lines: Array<{
    productId: string;
    productNameFa: string;
    optionId: string;
    optionLabel: string;
    qty: number;
    unitPrice?: number | null;
  }>;
  totalPrice?: number | null;
  messageText: string;
  status: 'NEW' | 'CONTACTED' | 'SHIPPED' | 'CANCELLED';
  channelType?: string | null;
  channelValue?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FaqItemRecord {
  id: string;
  anchorId: string;
  question: string;
  answer: string;
  category: string;
  categoryLabel?: string | null;
  sortOrder: number;
  isPublished: boolean;
  featuredInNav: boolean;
  featuredOnHome: boolean;
  relatedArticleSlug?: string | null;
  relatedArticleLabel?: string | null;
  extraData?: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface MagazineArticleRecord {
  id: string;
  slug: string;
  title: string;
  shortTitle?: string | null;
  subtitle?: string | null;
  excerpt: string;
  coverImage?: string | null;
  category: string;
  categoryLabel?: string | null;
  badge?: string | null;
  theme: string;
  readTime?: string | null;
  readTimeMinutes?: number | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  sortOrder: number;
  featuredInNav: boolean;
  navOrder: number;
  sections?: any;
  seoTitle?: string | null;
  seoDescription?: string | null;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type AppPrismaClient = PrismaClient;

// Global singleton for PrismaClient to prevent connection pool exhaustion during hot-reloads
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required to initialize PrismaClient');
  }
  const requirePg = createRequire(import.meta.url);
  const { Pool } = requirePg('pg') as {
    Pool: new (config: {
      connectionString: string;
      max?: number;
      idleTimeoutMillis?: number;
      connectionTimeoutMillis?: number;
    }) => { on: (event: 'error', listener: (err: Error) => void) => void };
  };
  const pool = new Pool({
    connectionString,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', (err: Error) => {
    console.error('[Postgres Pool Error]', err);
  });
  const adapter = new PrismaPg(pool as any);
  return new PrismaClient({ adapter });
}

let activeDb: AppPrismaClient;
let prismaInstance: PrismaClient;

// Route to mock DB in test, or explicitly opted-in local development (never in production).
if (
  process.env.NODE_ENV === 'test' ||
  (process.env.NODE_ENV === 'development' && process.env.USE_MOCK_DB === 'true')
) {
  const { mockDb } = require('./mock-client.ts');
  activeDb = mockDb as unknown as AppPrismaClient;
  prismaInstance = activeDb as unknown as PrismaClient;
} else {
  prismaInstance = globalForPrisma.prisma ?? createPrismaClient();
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prismaInstance;
  }
  activeDb = prismaInstance;
}

export const prisma: PrismaClient = prismaInstance;
export const db: AppPrismaClient = activeDb;
export default db;
