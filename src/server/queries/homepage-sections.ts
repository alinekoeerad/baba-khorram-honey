/**
 * Homepage Sections Queries (Brief Section 7)
 *
 * Implements:
 * - getPublicHomepageSections: returns only ACTIVE sections sorted by sortOrder
 * - getPreviewHomepageSections: returns all sections (including DRAFT, DISABLED)
 * - getHomepageSectionsAdmin: returns all sections for CMS management
 * - getHomepageSectionById: returns a specific section with its content and items
 * - Auto-initialization with canonical prototype sections if table is empty
 */

import { db } from '@/server/db/client';
import { SectionStatus, SectionType, SectionBackground } from '@prisma/client';

export interface HomepageSectionViewModel {
  id: string;
  type: string;
  template: string;
  status: SectionStatus;
  sortOrder: number;
  background: 'NONE' | 'WOOD';
  internalName: string;
  content: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_SECTIONS_INIT = [
  {
    internalName: 'اسلایدر هیرو اصلی',
    type: 'HERO' as SectionType,
    template: 'hero-default',
    status: 'ACTIVE' as SectionStatus,
    sortOrder: 0,
    background: 'NONE' as SectionBackground,
    content: {
      schemaVersion: 1,
      title: 'عسل باباخُرم',
      subtitle: '',
      images: [
        {
          desktopImageUrl: '/images/hero/photo_35.jpg',
          desktopImageId: null,
          tabletImageUrl: null,
          tabletImageId: null,
          mobileImageUrl: null,
          mobileImageId: null,
          url: '/images/hero/photo_35.jpg',
          alt: 'شهد زرین و کندوهای عسل طبیعی باباخُرم',
          deviceTarget: 'all',
          focalPoint: 'center',
        },
        {
          desktopImageUrl: '/images/hero/photo_32.jpg',
          desktopImageId: null,
          tabletImageUrl: null,
          tabletImageId: null,
          mobileImageUrl: null,
          mobileImageId: null,
          url: '/images/hero/photo_32.jpg',
          alt: 'مراتع سرسبز کوهستانی و زنبورداری سنتی',
          deviceTarget: 'all',
          focalPoint: 'center',
        },
        {
          desktopImageUrl: '/images/hero/photo_33.jpg',
          desktopImageId: null,
          tabletImageUrl: null,
          tabletImageId: null,
          mobileImageUrl: null,
          mobileImageId: null,
          url: '/images/hero/photo_33.jpg',
          alt: 'زنبورداران پرتلاش و متعهد باباخُرم',
          deviceTarget: 'all',
          focalPoint: 'center',
        },
      ],
    },
  },
  {
    internalName: 'معرفی برند باباخُرم',
    type: 'IMAGE_TEXT' as SectionType,
    template: 'image-text-rect',
    status: 'ACTIVE' as SectionStatus,
    sortOrder: 1,
    background: 'NONE' as SectionBackground,
    content: {
      schemaVersion: 1,
      kicker: '',
      title: 'تنوعی از دل طبیعت، تعهدی به کیفیت و اعتماد',
      body: 'با نزدیک به یک دهه تجربه، عشق به کیفیت و احترام به انتخاب شما، در مسیر عرضه عسل و فرآورده‌های زنبورعسل گام برداشته‌ایم. با گردآوری مجموعه‌ای متنوع از عسل‌های مناطق مختلف ایران و ارائه محصولاتی همچون ژل رویال، گرده گل و بره‌موم، تلاش کرده‌ایم دنیایی متنوع از طعم‌ها و ویژگی‌های منحصربه‌فرد طبیعت را در اختیار شما قرار دهیم. کیفیت محصولات، آزمایش و بررسی پیش از عرضه و همراهی کارشناسان ما، بخشی از تعهد باباخُرم به اعتماد و رضایت شماست.',
      image: { url: '/images/hero/feature-honey.jpg', alt: 'عسل اصیل و طبیعی باباخُرم' },
      imagePosition: 'LEFT',
      theme: 'GREEN',
      cta: { type: 'ABOUT_PAGE', label: 'بیشتر' },
    },
  },
  {
    internalName: 'شبکه محصولات ممتاز باباخُرم',
    type: 'CARD_CAROUSEL' as SectionType,
    template: 'carousel-cards',
    status: 'ACTIVE' as SectionStatus,
    sortOrder: 2,
    background: 'WOOD' as SectionBackground,
    content: {
      schemaVersion: 1,
      title: 'محصولات ممتاز باباخُرم',
      subtitle: 'عسل‌های خام و تک‌گل برداشت‌شده از پوشش گیاهی بکر و کوهستانی',
      source: 'PRODUCTS',
      maxItems: 12,
      cta: { type: 'PRODUCTS_PAGE', label: 'مشاهده همه محصولات' },
    },
  },
  {
    internalName: 'کاروسل دستور پخت‌های منتخب',
    type: 'CARD_CAROUSEL' as SectionType,
    template: 'carousel-cards',
    status: 'ACTIVE' as SectionStatus,
    sortOrder: 3,
    background: 'WOOD' as SectionBackground,
    content: {
      schemaVersion: 1,
      title: 'رسپی با عسل',
      subtitle: 'صبحانه‌ها، دسرها و نوشیدنی‌های اصیل تهیه‌شده با عسل خالص',
      source: 'RECIPES',
      maxItems: 12,
      cta: { type: 'RECIPES_PAGE', label: 'مشاهده همه دستورها' },
    },
  },
  {
    internalName: 'فرآیند رس بستن عسل',
    type: 'IMAGE_TEXT' as SectionType,
    template: 'image-text-circle',
    status: 'ACTIVE' as SectionStatus,
    sortOrder: 4,
    background: 'WOOD' as SectionBackground,
    content: {
      schemaVersion: 1,
      kicker: 'دانش عسل و سلامت',
      title: 'فرآیند رس بستن یا کریستالیزه شدن عسل',
      body: 'چرا برخی عسل‌ها زود سفت می‌شوند و برخی سال‌ها روان می‌مانند؟ آیا رس بستن نشانه تقلب است یا اصالت؟ با علم فیزیکوشیمی عسل، تفاوت عسل‌های روان و رس‌بسته و روش ایمن مایع کردن آن بدون آسیب به آنزیم‌ها آشنا شوید.',
      image: { url: '/images/products/astragalus.webp', alt: 'فرآیند رس بستن یا کریستالیزه شدن عسل' },
      imagePosition: 'RIGHT',
      theme: 'ORANGE',
      cta: { type: 'INTERNAL_PATH', path: '/magazine/crystallization', label: 'مطالعه در مجله علمی' },
    },
  },
];

let defaultSectionsInitPromise: Promise<void> | null = null;

async function ensureDefaultSections(): Promise<void> {
  if (!defaultSectionsInitPromise) {
    defaultSectionsInitPromise = (async () => {
      try {
        await db.$transaction(async (tx: any) => {
          const count = await tx.homepageSection.count();
          if (count === 0) {
            await tx.homepageSection.createMany({
              data: DEFAULT_SECTIONS_INIT,
            });
          }
        });
      } catch {
        // If database unavailable or during build, skip
      }
    })();
  }
  await defaultSectionsInitPromise;
}

/**
 * Public Homepage: returns strictly ACTIVE sections in sortOrder.
 */
export async function getPublicHomepageSections(): Promise<HomepageSectionViewModel[]> {
  await ensureDefaultSections();

  try {
    const sections = await db.homepageSection.findMany({
      where: {
        status: 'ACTIVE',
      },
      orderBy: {
        sortOrder: 'asc',
      },
    });

    return sections.map((s: any) => ({
      id: s.id,
      type: s.type,
      template: s.template,
      status: s.status,
      sortOrder: s.sortOrder,
      background: s.background as 'NONE' | 'WOOD',
      internalName: s.internalName,
      content: (s.content as Record<string, any>) || {},
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  } catch {
    return [];
  }
}

/**
 * Admin Preview Homepage: returns all sections including DRAFT and DISABLED.
 */
export async function getPreviewHomepageSections(): Promise<HomepageSectionViewModel[]> {
  await ensureDefaultSections();

  try {
    const sections = await db.homepageSection.findMany({
      orderBy: {
        sortOrder: 'asc',
      },
    });

    return sections.map((s: any) => ({
      id: s.id,
      type: s.type,
      template: s.template,
      status: s.status,
      sortOrder: s.sortOrder,
      background: s.background as 'NONE' | 'WOOD',
      internalName: s.internalName,
      content: (s.content as Record<string, any>) || {},
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  } catch {
    return [];
  }
}

/**
 * Admin CMS list view: all sections ordered by sortOrder.
 */
export async function getHomepageSectionsAdmin(): Promise<HomepageSectionViewModel[]> {
  return getPreviewHomepageSections();
}

/**
 * Get single section for admin editing.
 */
export async function getHomepageSectionById(id: string): Promise<HomepageSectionViewModel | null> {
  try {
    const section = await db.homepageSection.findUnique({
      where: { id },
    });

    if (!section) return null;

    return {
      id: section.id,
      type: section.type,
      template: section.template,
      status: section.status,
      sortOrder: section.sortOrder,
      background: section.background as 'NONE' | 'WOOD',
      internalName: section.internalName,
      content: (section.content as Record<string, any>) || {},
      createdAt: section.createdAt,
      updatedAt: section.updatedAt,
    };
  } catch {
    return null;
  }
}
