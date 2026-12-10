import 'server-only';

import { db } from '../db/client';
import { recordAuditLog } from './audit-log-service';
import {
  aboutPageContentSchema,
  DEFAULT_ABOUT_CONTENT,
  type AboutPageContent,
} from '@/lib/about-content';

export async function getAboutPageContent(): Promise<AboutPageContent> {
  try {
    const row = await db.siteSettings.findUnique({
      where: { id: 1 },
      select: { aboutContent: true },
    });

    if (!row || !row.aboutContent) {
      return DEFAULT_ABOUT_CONTENT;
    }

    const parsed = aboutPageContentSchema.safeParse(row.aboutContent);
    if (!parsed.success) {
      return DEFAULT_ABOUT_CONTENT;
    }

    return parsed.data;
  } catch {
    return DEFAULT_ABOUT_CONTENT;
  }
}

export async function updateAboutPageContent(
  input: AboutPageContent,
  actorUserId?: string
): Promise<AboutPageContent> {
  const validated = aboutPageContentSchema.parse(input);

  await db.siteSettings.upsert({
    where: { id: 1 },
    update: {
      aboutContent: validated as any,
    },
    create: {
      id: 1,
      aboutContent: validated as any,
    },
  });

  if (actorUserId) {
    await recordAuditLog({
      userId: actorUserId,
      action: 'UPDATE',
      entityType: 'SITE_SETTINGS',
      entityId: 'about-page',
      summary: `ویرایش محتوای صفحه درباره ما (${validated.title})`,
    });
  }

  return validated;
}
