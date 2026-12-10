-- ===============================================================
-- Reconcile Schema Drift, Indexes, and Raw SQL Extras (Idempotent)
-- ===============================================================

-- 1) Missing columns on products and recipes
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "focalPoint" TEXT NOT NULL DEFAULT 'center';
ALTER TABLE "recipes" ADD COLUMN IF NOT EXISTS "focalPoint" TEXT NOT NULL DEFAULT 'center';

-- 2) Align site_settings column defaults with schema.prisma
ALTER TABLE "site_settings"
  ALTER COLUMN "address" SET DEFAULT 'کرج، جهانشهر، بلوار مولانا',
  ALTER COLUMN "workingHours" SET DEFAULT 'همه‌روزه از ساعت ۹:۰۰ الی ۲۱:۰۰',
  ALTER COLUMN "latitude" SET DEFAULT 35.8339878,
  ALTER COLUMN "longitude" SET DEFAULT 50.9915841,
  ALTER COLUMN "mapZoom" SET DEFAULT 15;

-- 3) Drop legacy unused join table removed from schema.prisma
DROP TABLE IF EXISTS "recipe_products";

-- 4) Create missing CMS tables: faq_items & magazine_articles
CREATE TABLE IF NOT EXISTS "faq_items" (
    "id" TEXT NOT NULL,
    "anchorId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "categoryLabel" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "featuredInNav" BOOLEAN NOT NULL DEFAULT false,
    "featuredOnHome" BOOLEAN NOT NULL DEFAULT false,
    "relatedArticleSlug" TEXT,
    "relatedArticleLabel" TEXT,
    "extraData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "faq_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "magazine_articles" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "shortTitle" TEXT,
    "subtitle" TEXT,
    "excerpt" TEXT NOT NULL,
    "coverImage" TEXT,
    "category" TEXT NOT NULL,
    "categoryLabel" TEXT,
    "badge" TEXT,
    "theme" "CardTheme" NOT NULL DEFAULT 'AUTO',
    "readTime" TEXT,
    "readTimeMinutes" INTEGER DEFAULT 5,
    "status" "ItemStatus" NOT NULL DEFAULT 'PUBLISHED',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "featuredInNav" BOOLEAN NOT NULL DEFAULT false,
    "navOrder" INTEGER NOT NULL DEFAULT 0,
    "sections" JSONB,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "publishedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "magazine_articles_pkey" PRIMARY KEY ("id")
);

-- 5) Drop redundant / superseded indexes
DROP INDEX IF EXISTS "products_slug_idx";
DROP INDEX IF EXISTS "recipes_slug_idx";
DROP INDEX IF EXISTS "order_share_links_code_idx";
DROP INDEX IF EXISTS "product_options_productId_sortOrder_idx";
DROP INDEX IF EXISTS "orders_status_createdAt_idx";
DROP INDEX IF EXISTS "magazine_articles_status_idx";

-- 6) Create missing unique, composite, and FK indexes
CREATE UNIQUE INDEX IF NOT EXISTS "faq_items_anchorId_key" ON "faq_items"("anchorId");
CREATE INDEX IF NOT EXISTS "faq_items_category_idx" ON "faq_items"("category");
CREATE INDEX IF NOT EXISTS "faq_items_sortOrder_idx" ON "faq_items"("sortOrder");
CREATE INDEX IF NOT EXISTS "faq_items_isPublished_sortOrder_idx" ON "faq_items"("isPublished", "sortOrder");

CREATE UNIQUE INDEX IF NOT EXISTS "magazine_articles_slug_key" ON "magazine_articles"("slug");
CREATE INDEX IF NOT EXISTS "magazine_articles_category_idx" ON "magazine_articles"("category");
CREATE INDEX IF NOT EXISTS "magazine_articles_status_sortOrder_idx" ON "magazine_articles"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "magazine_articles_sortOrder_idx" ON "magazine_articles"("sortOrder");

CREATE INDEX IF NOT EXISTS "sessions_expiresAt_idx" ON "sessions"("expiresAt");
CREATE INDEX IF NOT EXISTS "verifications_identifier_expiresAt_idx" ON "verifications"("identifier", "expiresAt");
CREATE INDEX IF NOT EXISTS "products_mainImageId_idx" ON "products"("mainImageId");
CREATE INDEX IF NOT EXISTS "product_options_productId_isAvailable_sortOrder_idx" ON "product_options"("productId", "isAvailable", "sortOrder");
CREATE INDEX IF NOT EXISTS "product_gallery_items_assetId_idx" ON "product_gallery_items"("assetId");
CREATE INDEX IF NOT EXISTS "recipes_mainImageId_idx" ON "recipes"("mainImageId");
CREATE INDEX IF NOT EXISTS "recipe_gallery_items_assetId_idx" ON "recipe_gallery_items"("assetId");
CREATE INDEX IF NOT EXISTS "section_items_productId_idx" ON "section_items"("productId");
CREATE INDEX IF NOT EXISTS "section_items_recipeId_idx" ON "section_items"("recipeId");
CREATE INDEX IF NOT EXISTS "contact_channels_isActive_acceptsOrders_type_idx" ON "contact_channels"("isActive", "acceptsOrders", "type");
CREATE INDEX IF NOT EXISTS "orders_status_createdAt_idx" ON "orders"("status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "orders_createdAt_idx" ON "orders"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "feedbacks_status_createdAt_idx" ON "feedbacks"("status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "feedbacks_type_createdAt_idx" ON "feedbacks"("type", "createdAt" DESC);

-- 7) Raw SQL Extras (pg_trgm, GIN indexes, and domain CHECK constraints)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "products_search_text_trgm_idx" ON "products" USING GIN ("searchText" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "recipes_search_text_trgm_idx" ON "recipes" USING GIN ("searchText" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "products_search_text_fts_idx" ON "products" USING GIN (to_tsvector('simple', "searchText"));
CREATE INDEX IF NOT EXISTS "recipes_search_text_fts_idx" ON "recipes" USING GIN (to_tsvector('simple', "searchText"));

ALTER TABLE "section_items"
  DROP CONSTRAINT IF EXISTS section_items_one_target_chk,
  ADD CONSTRAINT section_items_one_target_chk
  CHECK (("productId" IS NOT NULL)::int + ("recipeId" IS NOT NULL)::int = 1);

ALTER TABLE "site_settings"
  DROP CONSTRAINT IF EXISTS site_settings_single_row_chk,
  ADD CONSTRAINT site_settings_single_row_chk
  CHECK (id = 1);
