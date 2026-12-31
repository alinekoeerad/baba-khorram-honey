#!/usr/bin/env node

/**
 * Media Cleanup Script (PostgreSQL via Prisma)
 * Usage:
 *   node scripts/media-cleanup.mjs [--dry-run]
 * Scans MediaAssets older than 7 days in PostgreSQL.
 * Preserves all assets referenced by Products, Recipes, SiteSettings, HomepageSections, or MagazineArticles.
 * Deletes unreferenced orphan assets and their disk variants safely.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createCliPrisma } from './lib/prisma-cli.mjs';

const isDryRun = process.argv.includes('--dry-run');
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function scanJsonForAsset(json, targetId, storageKey) {
  if (!json) return false;
  if (typeof json === 'string') {
    if (json === targetId) return true;
    if (storageKey && json.includes(storageKey)) return true;
    return false;
  }
  if (Array.isArray(json)) {
    return json.some((item) => scanJsonForAsset(item, targetId, storageKey));
  }
  if (typeof json === 'object') {
    for (const [key, value] of Object.entries(json)) {
      if (
        (key === 'id' ||
          key === 'assetId' ||
          key === 'mediaId' ||
          key === 'imageId' ||
          key === 'desktopImageId' ||
          key === 'tabletImageId' ||
          key === 'mobileImageId') &&
        value === targetId
      ) {
        return true;
      }
      if (scanJsonForAsset(value, targetId, storageKey)) {
        return true;
      }
    }
  }
  return false;
}

function safeUnlinkInsideUploadDir(uploadDir, key) {
  if (!key || typeof key !== 'string') return;
  const cleanKey = key.trim().replace(/^\/+/, '').replace(/^uploads\//, '');
  if (!cleanKey) return;

  const resolved = path.resolve(uploadDir, cleanKey);
  if (!resolved.startsWith(uploadDir + path.sep)) {
    console.warn(`[WARN] Blocked unsafe path outside uploadDir: ${key}`);
    return;
  }

  if (fs.existsSync(resolved)) {
    const stat = fs.statSync(resolved);
    if (stat.isFile()) {
      fs.unlinkSync(resolved);
    }
  }
}

async function main() {
  console.log('----------------------------------------------------');
  console.log(
    `🧹 اجرای اسکریپت پاکسازی رسانه‌های بی‌استفاده (Media Cleanup) ${
      isDryRun ? '[حالت آزمایشی: DRY-RUN]' : '[حالت عملیاتی]'
    }`
  );
  console.log('----------------------------------------------------');

  const { prisma, close } = createCliPrisma();
  const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');

  try {
    const [mediaAssets, products, recipes, settings, homepageSections, magazineArticles] =
      await Promise.all([
        prisma.mediaAsset.findMany(),
        prisma.product.findMany({
          select: {
            mainImageId: true,
            gallery: { select: { assetId: true } },
          },
        }),
        prisma.recipe.findMany({
          select: {
            mainImageId: true,
            gallery: { select: { assetId: true } },
          },
        }),
        prisma.siteSettings.findFirst({
          select: {
            logoId: true,
            footerLogoId: true,
            ogImageId: true,
            aboutContent: true,
          },
        }),
        prisma.homepageSection.findMany({
          select: { content: true },
        }),
        prisma.magazineArticle.findMany({
          select: { coverImage: true, sections: true },
        }),
      ]);

    const now = Date.now();
    let scannedCount = 0;
    let newGraceCount = 0;
    let referencedCount = 0;
    const deleteCandidates = [];

    for (const asset of mediaAssets) {
      scannedCount++;
      const assetAge = now - new Date(asset.createdAt).getTime();

      if (assetAge < SEVEN_DAYS_MS) {
        newGraceCount++;
        continue;
      }

      let isReferenced = false;

      for (const p of products) {
        if (p.mainImageId === asset.id) isReferenced = true;
        if (Array.isArray(p.gallery) && p.gallery.some((g) => g.assetId === asset.id)) {
          isReferenced = true;
        }
        if (isReferenced) break;
      }

      if (!isReferenced) {
        for (const r of recipes) {
          if (r.mainImageId === asset.id) isReferenced = true;
          if (Array.isArray(r.gallery) && r.gallery.some((g) => g.assetId === asset.id)) {
            isReferenced = true;
          }
          if (isReferenced) break;
        }
      }

      if (!isReferenced && settings) {
        if (
          settings.logoId === asset.id ||
          settings.footerLogoId === asset.id ||
          settings.ogImageId === asset.id ||
          scanJsonForAsset(settings.aboutContent, asset.id, asset.storageKey)
        ) {
          isReferenced = true;
        }
      }

      if (!isReferenced) {
        for (const s of homepageSections) {
          if (scanJsonForAsset(s.content, asset.id, asset.storageKey)) {
            isReferenced = true;
            break;
          }
        }
      }

      if (!isReferenced) {
        for (const m of magazineArticles) {
          if (
            scanJsonForAsset(m.coverImage, asset.id, asset.storageKey) ||
            scanJsonForAsset(m.sections, asset.id, asset.storageKey)
          ) {
            isReferenced = true;
            break;
          }
        }
      }

      if (isReferenced) {
        referencedCount++;
      } else {
        deleteCandidates.push(asset);
      }
    }

    console.log(`• تعداد کل فایل‌های بررسی‌شده: ${scannedCount}`);
    console.log(`• فایل‌های تازه‌آپلودشده (کمتر از ۷ روز - امان): ${newGraceCount}`);
    console.log(`• فایل‌های در حال استفاده در سایت (حفظ قطعی): ${referencedCount}`);
    console.log(`• فایل‌های یتیم و بی‌استفاده (> ۷ روز): ${deleteCandidates.length}`);

    if (deleteCandidates.length > 0) {
      console.log('\nفهرست اقلام هدف پاکسازی:');
      for (const item of deleteCandidates) {
        console.log(
          `  - شناسه: ${item.id} | کلید: ${item.storageKey} | تاریخ: ${new Date(
            item.createdAt
          ).toLocaleDateString('fa-IR')}`
        );

        if (!isDryRun) {
          if (item.variants && typeof item.variants === 'object') {
            for (const variant of Object.values(item.variants)) {
              if (variant && typeof variant === 'object' && variant.key) {
                safeUnlinkInsideUploadDir(uploadDir, variant.key);
              }
            }
          }
          safeUnlinkInsideUploadDir(uploadDir, item.storageKey);
          await prisma.mediaAsset.delete({ where: { id: item.id } });
        }
      }

      if (!isDryRun) {
        console.log(`\n✓ ${deleteCandidates.length} فایل یتیم از دیتابیس و دیسک حذف شدند.`);
      } else {
        console.log('\n[DRY-RUN] هیچ فایلی حذف نشد.');
      }
    } else {
      console.log('\n✓ هیچ فایل یتیمی برای پاکسازی یافت نشد.');
    }

    console.log('----------------------------------------------------');
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error('Error during media cleanup:', err);
  process.exit(1);
});
