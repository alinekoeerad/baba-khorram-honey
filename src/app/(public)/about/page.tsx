import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, BookOpen, Compass, Phone, ShieldCheck, Sparkles } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { WoodBackground } from '@/components/ui/wood-background';
import { PillButton } from '@/components/ui/pill-button';

export const metadata: Metadata = {
  title: 'درباره ما | عسل باباخُرم',
  description:
    'عسل باباخُرم؛ کیفیت، تنوع و آگاهی در انتخاب. یک دهه تجربه در عرضه عسل‌های آزمایش‌شده و فرآورده‌های زنبورعسل.',
  alternates: {
    canonical: '/about',
  },
};

const ABOUT_SECTIONS = [
  {
    id: 'quality',
    title: 'کیفیت؛ اصلی که بر آن پایبندیم',
    icon: ShieldCheck,
    paragraphs: [
      'عسل‌های مجموعه باباخُرم از زنبورداران و تولیدکنندگان مختلف در سراسر کشور تأمین می‌شوند. تمامی محصولات پیش از عرضه مورد آزمایش قرار می‌گیرند و دارای برگه آزمایش هستند. همچنین محصولاتی که بر اساس نتایج آزمایش، معیارهای کیفی موردنظر مجموعه را تأمین نکنند، از چرخه عرضه خارج می‌شوند.',
      'این رویکرد با هدف حفظ کیفیت محصولات و ایجاد اطمینان خاطر بیشتر برای مشتریان دنبال می‌شود.',
    ],
  },
  {
    id: 'variety',
    title: 'تنوعی از عسل‌ها و فرآورده‌های زنبورعسل',
    icon: Sparkles,
    paragraphs: [
      'در مجموعه باباخُرم، تنوعی بی‌نظیر از عسل‌ها با منشأ گیاهی و جغرافیایی متفاوت عرضه می‌شود. در کنار انواع عسل، فرآورده‌هایی همچون ژل رویال، گرده گل و بره‌موم نیز در سبد محصولات مجموعه قرار دارند.',
      'این تنوع به مشتریان امکان می‌دهد با شناخت ویژگی‌های هر محصول و دریافت راهنمایی از کارشناسان فروش، انتخاب متناسب‌تری داشته باشند.',
    ],
  },
  {
    id: 'awareness',
    title: 'آگاهی، همراه با انتخاب',
    icon: BookOpen,
    paragraphs: [
      'ما معتقدیم انتخاب آگاهانه، زمانی شکل می‌گیرد که مشتری اطلاعات کافی و قابل اعتماد درباره محصول موردنظر خود در اختیار داشته باشد.',
      'به همین دلیل، در کنار فعالیت در زمینه عرضه عسل، به توسعه محتوای علمی و آموزشی نیز توجه ویژه‌ای داریم. بخش‌های مجله علمی، دانشنامه عسل و پرسش‌های متداول در وب‌سایت باباخُرم با هدف افزایش شناخت عمومی درباره عسل، گیاهان عسل‌خیز و فرآورده‌های زنبورعسل فراهم شده‌اند.',
      'همچنین کارشناسان فروش و بخش پشتیبانی مجموعه آماده ارائه راهنمایی و پاسخ‌گویی به پرسش‌های مشتریان هستند.',
    ],
  },
  {
    id: 'future',
    title: 'نگاهی به آینده',
    icon: Compass,
    paragraphs: [
      'عسل باباخُرم با تکیه بر یک دهه تجربه، تنوع محصولات، توجه به معیارهای کیفی و اهمیت دادن به آگاهی مشتریان، در مسیر توسعه فعالیت‌های خود گام برمی‌دارد.',
      'هدف ما تنها عرضه محصولات نیست؛ بلکه تلاش می‌کنیم با ارتقای کیفیت خدمات، گسترش دسترسی مشتریان و توسعه فعالیت‌های علمی و آموزشی، جایگاهی معتبر در زمینه عرضه عسل و شناخت تخصصی آن در کشور به دست آوریم.',
      'عسل باباخُرم؛ همراه شما در انتخاب آگاهانه عسل و فرآورده‌های زنبورعسل.',
    ],
  },
];

export default function AboutPage() {
  return (
    <WoodBackground className="py-12 md:py-16">
      <Container className="max-w-4xl">
        <article className="bg-white border-t-4 border-[#D9A441] shadow-xl rounded-none p-6 sm:p-10 md:p-14 space-y-10 text-[#2B2017]">
          {/* Header */}
          <header className="space-y-5 border-b border-[#EFE9E0] pb-8 text-right">
            <div className="inline-flex items-center gap-2 bg-[#FAF5EB] border border-[#E8DEC8] px-3.5 py-1.5 text-xs font-black text-[#B45309]">
              <Award className="w-4 h-4" />
              <span>درباره مجموعه عسل باباخُرم</span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#2B2017] leading-tight">
              عسل باباخُرم؛ کیفیت، تنوع و آگاهی در انتخاب
            </h1>

            <div className="space-y-4 text-[#4A3F35] text-sm sm:text-base leading-8 font-medium">
              <p>
                مجموعه عسل باباخُرم با یک دهه تجربه با هدف عرضه عسل و فرآورده‌های باکیفیت زنبورعسل فعالیت می‌کند. از ابتدای شکل‌گیری این مجموعه، رضایت مشتریان و فراهم آوردن امکان انتخاب آگاهانه، همواره از مهم‌ترین اصول فعالیت ما بوده است.
              </p>
              <p>
                ما در باباخُرم بر این باوریم که عرضه یک محصول باکیفیت، تنها بخشی از مسئولیت ما در برابر مشتریان است؛ شناخت درست محصول، ارائه اطلاعات معتبر و راهنمایی برای انتخاب متناسب با نیاز هر فرد نیز از اهمیت ویژه‌ای برخوردار است.
              </p>
            </div>
          </header>

          {/* Content Sections */}
          <div className="space-y-8">
            {ABOUT_SECTIONS.map((section) => {
              const Icon = section.icon;
              return (
                <section
                  key={section.id}
                  className="bg-[#FFFDF9] border border-[#EFE9E0] p-6 sm:p-8 space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#FAF5EB] border border-[#E8DEC8] flex items-center justify-center shrink-0 text-[#B45309]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-[#2B2017]">
                      {section.title}
                    </h2>
                  </div>

                  <div className="space-y-3 text-[#4A3F35] text-sm sm:text-base leading-8 font-medium">
                    {section.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Bottom Actions */}
          <footer className="pt-4 border-t border-[#EFE9E0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/products">
                <PillButton variant="gold">مشاهده محصولات</PillButton>
              </Link>
              <Link href="/magazine">
                <PillButton variant="green">مجله علمی عسل</PillButton>
              </Link>
            </div>

            <Link
              href="/contact"
              className="inline-flex items-center gap-2 text-sm font-black text-[#B45309] hover:text-[#92400E] transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>تماس با کارشناسان فروش و پشتیبانی</span>
            </Link>
          </footer>
        </article>
      </Container>
    </WoodBackground>
  );
}
