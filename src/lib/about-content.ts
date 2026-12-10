import { z } from 'zod';

export const aboutIconEnum = z.enum([
  'ShieldCheck',
  'Sparkles',
  'BookOpen',
  'Compass',
  'Award',
  'Heart',
]);

export type AboutIconKey = z.infer<typeof aboutIconEnum>;

export const aboutSectionSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().trim().min(1, 'عنوان بخش الزامی است').max(160),
  icon: aboutIconEnum.default('Award'),
  paragraphs: z
    .array(z.string().trim().min(1))
    .min(1, 'هر بخش باید حداقل یک پاراگراف داشته باشد'),
});

export type AboutSectionItem = z.infer<typeof aboutSectionSchema>;

export const aboutCtaSchema = z.object({
  label: z.string().trim().min(1, 'عنوان دکمه الزامی است').max(80),
  href: z
    .string()
    .trim()
    .min(1, 'لینک الزامی است')
    .refine((val) => val.startsWith('/') && !val.startsWith('//'), {
      message: 'مسیر لینک باید با / شروع شود.',
    }),
});

export const aboutPageContentSchema = z.object({
  badgeText: z.string().trim().max(120).default('درباره مجموعه عسل باباخُرم'),
  title: z.string().trim().min(1, 'تیتر اصلی صفحه الزامی است').max(200),
  introParagraphs: z
    .array(z.string().trim().min(1))
    .min(1, 'حداقل یک پاراگراف مقدمه الزامی است'),
  showStoreImage: z.boolean().default(true),
  storeImageUrl: z.string().trim().nullable().optional(),
  storeImageAlt: z
    .string()
    .trim()
    .max(200)
    .default('نمای داخلی فروشگاه عسل باباخُرم و قفسه‌های عسل طبیعی'),
  storeImageCaption: z.string().trim().max(300).optional().default(''),
  sections: z.array(aboutSectionSchema).min(1, 'حداقل یک بخش محتوایی الزامی است'),
  ctaPrimary: aboutCtaSchema,
  ctaSecondary: aboutCtaSchema,
  contactLinkText: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .default('تماس با کارشناسان فروش و پشتیبانی'),
  seoTitle: z.string().trim().max(160).optional().default(''),
  seoDescription: z.string().trim().max(320).optional().default(''),
});

export type AboutPageContent = z.infer<typeof aboutPageContentSchema>;

export const DEFAULT_STORE_IMAGE_URL = '/images/store-interior.jpg';

export const DEFAULT_ABOUT_CONTENT: AboutPageContent = {
  badgeText: 'درباره مجموعه عسل باباخُرم',
  title: 'عسل باباخُرم؛ کیفیت، تنوع و آگاهی در انتخاب',
  introParagraphs: [
    'مجموعه عسل باباخُرم با یک دهه تجربه با هدف عرضه عسل و فرآورده‌های باکیفیت زنبورعسل فعالیت می‌کند. از ابتدای شکل‌گیری این مجموعه، رضایت مشتریان و فراهم آوردن امکان انتخاب آگاهانه، همواره از مهم‌ترین اصول فعالیت ما بوده است.',
    'ما در باباخُرم بر این باوریم که عرضه یک محصول باکیفیت، تنها بخشی از مسئولیت ما در برابر مشتریان است؛ شناخت درست محصول، ارائه اطلاعات معتبر و راهنمایی برای انتخاب متناسب با نیاز هر فرد نیز از اهمیت ویژه‌ای برخوردار است.',
  ],
  showStoreImage: true,
  storeImageUrl: DEFAULT_STORE_IMAGE_URL,
  storeImageAlt: 'نمای داخلی فروشگاه عسل باباخُرم و قفسه‌های عسل طبیعی',
  storeImageCaption:
    'نمای داخلی فروشگاه عسل باباخُرم؛ عرضه مستقیم تنوعی از عسل‌های آزمایش‌شده و فرآورده‌های زنبورعسل',
  sections: [
    {
      id: 'quality',
      title: 'کیفیت؛ اصلی که بر آن پایبندیم',
      icon: 'ShieldCheck',
      paragraphs: [
        'عسل‌های مجموعه باباخُرم از زنبورداران و تولیدکنندگان مختلف در سراسر کشور تأمین می‌شوند. تمامی محصولات پیش از عرضه مورد آزمایش قرار می‌گیرند و دارای برگه آزمایش هستند. همچنین محصولاتی که بر اساس نتایج آزمایش، معیارهای کیفی موردنظر مجموعه را تأمین نکنند، از چرخه عرضه خارج می‌شوند.',
        'این رویکرد با هدف حفظ کیفیت محصولات و ایجاد اطمینان خاطر بیشتر برای مشتریان دنبال می‌شود.',
      ],
    },
    {
      id: 'variety',
      title: 'تنوعی از عسل‌ها و فرآورده‌های زنبورعسل',
      icon: 'Sparkles',
      paragraphs: [
        'در مجموعه باباخُرم، تنوعی بی‌نظیر از عسل‌ها با منشأ گیاهی و جغرافیایی متفاوت عرضه می‌شود. در کنار انواع عسل، فرآورده‌هایی همچون ژل رویال، گرده گل و بره‌موم نیز در سبد محصولات مجموعه قرار دارند.',
        'این تنوع به مشتریان امکان می‌دهد با شناخت ویژگی‌های هر محصول و دریافت راهنمایی از کارشناسان فروش، انتخاب متناسب‌تری داشته باشند.',
      ],
    },
    {
      id: 'awareness',
      title: 'آگاهی، همراه با انتخاب',
      icon: 'BookOpen',
      paragraphs: [
        'ما معتقدیم انتخاب آگاهانه، زمانی شکل می‌گیرد که مشتری اطلاعات کافی و قابل اعتماد درباره محصول موردنظر خود در اختیار داشته باشد.',
        'به همین دلیل، در کنار فعالیت در زمینه عرضه عسل، به توسعه محتوای علمی و آموزشی نیز توجه ویژه‌ای داریم. بخش‌های مجله علمی، دانشنامه عسل و پرسش‌های متداول در وب‌سایت باباخُرم با هدف افزایش شناخت عمومی درباره عسل، گیاهان عسل‌خیز و فرآورده‌های زنبورعسل فراهم شده‌اند.',
        'همچنین کارشناسان فروش و بخش پشتیبانی مجموعه آماده ارائه راهنمایی و پاسخ‌گویی به پرسش‌های مشتریان هستند.',
      ],
    },
    {
      id: 'future',
      title: 'نگاهی به آینده',
      icon: 'Compass',
      paragraphs: [
        'عسل باباخُرم با تکیه بر یک دهه تجربه، تنوع محصولات، توجه به معیارهای کیفی و اهمیت دادن به آگاهی مشتریان، در مسیر توسعه فعالیت‌های خود گام برمی‌دارد.',
        'هدف ما تنها عرضه محصولات نیست؛ بلکه تلاش می‌کنیم با ارتقای کیفیت خدمات، گسترش دسترسی مشتریان و توسعه فعالیت‌های علمی و آموزشی، جایگاهی معتبر در زمینه عرضه عسل و شناخت تخصصی آن در کشور به دست آوریم.',
        'عسل باباخُرم؛ همراه شما در انتخاب آگاهانه عسل و فرآورده‌های زنبورعسل.',
      ],
    },
  ],
  ctaPrimary: {
    label: 'مشاهده محصولات',
    href: '/products',
  },
  ctaSecondary: {
    label: 'مجله علمی عسل',
    href: '/magazine',
  },
  contactLinkText: 'تماس با کارشناسان فروش و پشتیبانی',
  seoTitle: 'درباره ما | عسل باباخُرم',
  seoDescription:
    'عسل باباخُرم؛ کیفیت، تنوع و آگاهی در انتخاب. یک دهه تجربه در عرضه عسل‌های آزمایش‌شده و فرآورده‌های زنبورعسل.',
};
