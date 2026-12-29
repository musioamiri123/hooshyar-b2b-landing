import { createHooshYar3DScene } from './tower-scene3d.js';
import { createTowerGuideBot } from './tower-guide-bot.js';

const WORKER_BASE_URL = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev';
const WORKER_API_URL = `${WORKER_BASE_URL}/api/consultation`;
const BG_MUSIC_SRC = './assets/lofi-background.mp3';
const LANG_STORAGE_KEY = 'b2b_landing_lang';
const THEME_STORAGE_KEY = 'b2b_landing_theme';

const FLOOR_META = [
  { id: 'floor-0', code: '00' },
  { id: 'floor-1', code: '01' },
  { id: 'floor-2', code: '02' },
  { id: 'floor-3', code: '03' },
  { id: 'floor-4', code: '04' },
  { id: 'floor-5', code: '05' },
];

const COPY = {
  fa: {
    meta: {
      title: 'هوش‌یار سازمانی | راهکارهای هوش مصنوعی و اتوماسیون برای کسب‌وکارها',
      description:
        'هوش‌یار سازمانی (مصطفی امیری): دستیار هوشمند تلگرام از ۱۸ میلیون تومان، خودکارسازی کسب‌وکار، دستیار صوتی سه‌بعدی هوش‌آوا، استودیو محتوا و آموزش عملی هوش مصنوعی.',
    },
    a11y: {
      skip: 'رفتن به محتوای اصلی',
      soundOff: 'پخش صدای پس‌زمینه (اختیاری)',
      soundOn: 'قطع صدای پس‌زمینه',
      themeToDark: 'تغییر به حالت تاریک',
      themeToLight: 'تغییر به حالت روشن',
      menuOpen: 'باز کردن منو',
      menuClose: 'بستن منو',
      close: 'بستن',
    },
    brand: 'هوش‌یار سازمانی',
    nav: {
      home: 'خانه',
      solutions: 'خدمات',
      shop: 'فروشگاه AI',
      advisor: 'مشاور هوشمند شغل',
      cases: 'نمونه‌کارها',
      pricing: 'تعرفه‌ها',
      journal: 'مجله',
      consultation: 'مشاوره',
      liveShortcut: 'تست زنده هوش‌آوا',
      allServices: 'صفحه کامل خدمات',
    },
    mobileMenu: {
      pages: 'بخش‌های سایت',
      floors: 'دسترسی سریع به بخش‌ها',
      telegram: 'ربات تلگرام \u2066@hoshyar_helpbot\u2069',
    },
    hero: {
      splitStartTop: 'کارهای تکراری رو',
      splitStartBig: 'خودکار کن',
      splitEndTop: 'با خیال راحت',
      splitEndBig: 'رشد کن',
      eyebrow: 'همراه هوشمند کسب‌وکار تو',
      title: 'کارهای تکراری رو بسپار به هوش مصنوعی!',
      slogan: 'هزینه‌ت کمتر می‌شه، کارت سریع‌تر راه می‌افته و ۲۴ ساعته هوای مشتری‌هات رو داریم.',
      primaryCta: 'ببین چیکار می‌کنیم',
      secondaryCta: 'تست زنده هوش‌آوا',
      trustTitle: 'ربات تلگراممون الان روشنه',
      trustSub: 'همین الان با \u2066@hoshyar_helpbot\u2069 چت کن',
      p1: 'پاسخ ۲۴ ساعته',
      p2: 'خودکارسازی',
      p3: 'صوت زنده',
      featuredLabel: 'محبوب‌ترین شروع',
      featuredTitle: 'دستیار هوشمند تلگرام',
      featuredSub: 'جواب مشتری، ثبت سفارش و گزارش مدیر',
      featuredPrice: 'شروع از ۱۸ میلیون',
    },
    heroStore: {
      splitStartTop: 'جعبه ابزارتو',
      splitStartBig: 'پر کن',
      splitEndTop: 'خرید ابزارهای',
      splitEndBig: 'هوش مصنوعی',
      eyebrow: 'خرید ابزارهای هوش مصنوعی',
      title: 'جعبه ابزارتو پر کن!',
      slogan: 'خرید ابزارهای هوش مصنوعی — از ChatGPT و جمینای تا کلود، کرسر و Veo 3؛ بیا تو فروشگاه، ابزارت رو بردار و کارت رو چند برابر سریع‌تر کن!',
      primaryCta: 'بیا تو فروشگاه و ببین',
      secondaryCta: 'سفارش سریع تو تلگرام',
      trustTitle: 'نمی‌دونی کدوم ابزار به کارت میاد؟',
      trustSub: 'شغلت رو بنویس تا هوش مصنوعی فوری پیشنهاد بده',
      p1: '۳۷+ ابزار AI',
      p2: 'پشتیبانی تلگرام',
      p3: 'قیمت روز',
      featuredLabel: 'فروشگاه ابزارهای AI',
      featuredTitle: 'جعبه ابزار هوش مصنوعی',
      featuredSub: 'اکانت‌های آماده با پشتیبانی مستقیم تلگرام',
      featuredPrice: 'مشاهده و خرید ←',
    },
    heroSwitcher: {
      tab0: '۰۱ اتوماسیون کسب‌وکار',
      tab1: '۰۲ فروشگاه ابزارهای AI',
    },
    covers: {
      eyebrow: 'چی برات می‌سازیم؟',
      title: 'روی هر کارت بزن تا ببینی چطور کار می‌کنه',
      slogan: 'ساده، واقعی و قابل تست همین الان.',
    },
    floor5: {
      kicker: 'شروع کن',
      title: 'از کجا شروع کنیم؟',
      slogan: 'یه گپ رایگان ۳۰ دقیقه‌ای بزنیم تا ببینیم کدوم کار رو اول خودکار کنیم.',
      cta: 'رزرو مشاوره رایگان',
      tgCta: 'چت با ربات \u2066@hoshyar_helpbot\u2069',
    },
    footer: {
      contactPage: 'تماس با ما',
      classic: 'نمای کلاسیک',
      copy: 'هوش‌یار سازمانی — مصطفی امیری',
    },
    coverUi: {
      tapCue: 'بزن روش تا جزئیاتش رو ببینی',
      videoSlotLabel: 'جایگاه ویدیوی معرفی (۲۰ تا ۴۵ ثانیه)',
      videoSlotNote: 'ویدیوی کوتاه معرفی بدون پخش خودکار صدا اینجا قرار می‌گیره.',
    },
    modal: {
      kicker: 'مشاوره رایگان کسب‌وکار',
      title: 'بیا رایگان مشورت کنیم',
      sub: 'پیامت مستقیم میاد رو پنل تلگرام مصطفی امیری و ظرف یک روز کاری باهات تماس می‌گیریم.',
      name: 'نام و نام خانوادگی',
      namePh: 'مثلاً: علی رضایی',
      company: 'نام شرکت یا کسب‌وکار',
      companyPh: 'مثلاً: گروه تولیدی سپهر',
      size: 'اندازه تیم',
      sizeOptions: [
        { value: '1-15', label: '۱ تا ۱۵ نفر' },
        { value: '16-50', label: '۱۶ تا ۵۰ نفر' },
        { value: '51-150', label: '۵۱ تا ۱۵۰ نفر' },
        { value: '151-500', label: 'بیش از ۱۵۰ نفر' },
      ],
      contact: 'شماره تماس یا ایمیل',
      contactPh: '09123456789',
      challenge: 'کدوم بخش کارت رو بیشتر دوست داری راحت‌تر کنی؟',
      challengePh: 'مثلاً: ساخت ربات تلگرام برای جواب دادن به مشتری‌ها...',
      submit: 'بفرست برای مشاوره رایگان',
      sending: 'داریم می‌فرستیم...',
      ok: 'ایول! درخواستت با کد {ref} ثبت شد. خیلی زود باهات تماس می‌گیریم.',
      errRequired: 'لطفاً اسمت، اسم شرکت، شماره تماس یا ایمیل و یه توضیح کوتاه (حداقل ۱۰ حرف) بنویس.',
      errNet: 'اتصال یه لحظه قطع شد؛ مستقیم تو ربات @hoshyar_helpbot پیام بده.',
    },
    stations: {
      1: {
        num: '01',
        floorLabel: 'بخش ۰۱',
        shortTitle: 'دستیار تلگرام',
        title: 'دستیار هوشمند تلگرام',
        slogan: '۲۴ ساعته جواب مشتری رو می‌ده و سفارش می‌گیره.',
        badge: 'شروع از ۱۸ میلیون',
        cover: './assets/studio/cover-01-telegram.webp',
        duration: '0:35',
        videoSrc: '',
        summary: 'مشتری پیام می‌ده یا ویس می‌فرسته، رباتت همون لحظه جوابش رو می‌ده، سفارشش رو ثبت می‌کنه و گزارشش رو می‌فرسته رو گوشی خودت.',
        priceTag: 'شروع از ۱۸ میلیون تومان',
        benefits: [
          'جواب دادن ۲۴ ساعته (هم متنی هم صوتی) به مشتری‌ها',
          'ثبت خودکار سفارش و شماره تماس تو پنل تلگرام خودت',
          'امکان ساخت مینی‌اپ اختصاصی برای خدمات و محصولاتت',
        ],
        proofTag: 'همین الان زنده‌ست',
        proofText: 'ربات @hoshyar_helpbot الان روشنه؛ یه پیام یا ویس بفرست تا خودت ببینی چطور جواب می‌ده.',
        primaryAction: { type: 'consult', label: 'بیا درباره رباتت حرف بزنیم' },
        secondaryAction: { type: 'link', href: 'https://t.me/hoshyar_helpbot', label: 'تست @hoshyar_helpbot', external: true },
        prefill: 'سلام! درباره ساخت دستیار هوشمند و پنل مدیریتی تلگرام (شروع از ۱۸ میلیون) می‌خوام صحبت کنیم.',
      },
      2: {
        num: '02',
        floorLabel: 'بخش ۰۲',
        shortTitle: 'خودکارسازی',
        title: 'خودکارسازی کسب‌وکار',
        slogan: 'از اکسل‌کاری و کارهای تکراری راحت شو.',
        badge: '',
        cover: './assets/studio/cover-02-automation.webp',
        duration: '0:30',
        videoSrc: '',
        summary: 'سفارش‌ها، موجودی انبار و گزارش‌های روزانه خودشون بدون خطا انجام می‌شن تا تیمت برسه به کارهای مهم‌تر.',
        priceTag: '',
        benefits: [
          'وصل کردن فروش، انبار و پیگیری مشتری بدون کپی‌پیست دستی',
          'ارسال گزارش‌های منظم برای مدیر بدون درگیری با اکسل',
          'سوار شدن روی ابزارهای الان خودت، بدون اینکه کار تیمت بخوابه',
        ],
        proofTag: 'نتایج و نمونه‌کارها',
        proofText: 'نمونه‌کار واقعی جت اکانت، مقایسه قبل و بعد و ماشین‌حساب صرفه‌جویی رو می‌تونی تو صفحه نمونه‌کارها ببینی.',
        primaryAction: { type: 'consult', label: 'ببینیم چیا رو می‌شه خودکار کرد' },
        secondaryAction: { type: 'link', href: './service.html?id=automation', label: 'توضیحات بیشتر', external: false },
        prefill: 'سلام! می‌خوام ببینیم کدوم کارهای تکراری کسب‌وکارمون رو می‌شه خودکار کرد.',
      },
      3: {
        num: '03',
        floorLabel: 'بخش ۰۳',
        shortTitle: 'هوش‌آوا',
        title: 'هوش‌آوا',
        slogan: 'همکار صوتی سه‌بعدی که تو سایتت با مشتری حرف می‌زنه.',
        badge: 'تست زنده',
        cover: './assets/studio/cover-03-voice.webp',
        duration: '0:25',
        videoSrc: '',
        summary: 'مشتری میاد تو سایتت، میکروفون رو می‌زنه و مستقیم با صدای طبیعی فارسی با ربات اختصاصی تو صحبت می‌کنه.',
        priceTag: '',
        benefits: [
          'حرف زدن زنده به فارسی و انگلیسی، مستقیم تو مرورگر',
          'جواب دادن به سوال‌های مشتری و هدایتش به تلگرام یا خرید',
          'آموزش‌دیده دقیقاً با لحن، قیمت‌ها و محصولات خودت',
        ],
        proofTag: 'همین الان امتحانش کن',
        proofText: 'نیازی به نصب هیچی نیست؛ برو صفحه تست زنده و مستقیم با هوش‌آوا حرف بزن.',
        liveQuickCta: 'تست زنده',
        primaryAction: { type: 'link', href: './live-demo.html', label: 'با هوش‌آوا زنده حرف بزن', external: false },
        secondaryAction: { type: 'consult', label: 'می‌خوام برای سایت خودم بسازیم' },
        prefill: 'سلام! درباره گذاشتن دستیار صوتی سه‌بعدی هوش‌آوا روی سایتمون می‌خوام مشورت بگیرم.',
      },
      4: {
        num: '04',
        floorLabel: 'بخش ۰۴',
        shortTitle: 'استودیو و آموزش',
        title: 'استودیو و آموزش هوش مصنوعی',
        slogan: 'ویدیوی تبلیغاتی خفن می‌سازیم و تیمت رو هم راه می‌ندازیم.',
        badge: '',
        cover: './assets/studio/cover-04-studio.webp',
        duration: '0:40',
        videoSrc: '',
        summary: 'هم برای برندت ویدیو و محتوای حرفه‌ای می‌سازیم، هم با جلسات کوتاه و عملی به کارمندات یاد می‌دیم چطور تو کار روزمره‌شون از هوش مصنوعی استفاده کنن.',
        priceTag: '',
        benefits: [
          'ساخت تیزر تبلیغاتی و معرفی محصول با کیفیت واقعی',
          'آموزش‌های کوتاه و عملی ۲۵ دقیقه‌ای برای مدیران و پرسنل',
          'یادگیری ابزارهایی که واقعاً هر روز به درد کار تیمت می‌خوره',
        ],
        proofTag: 'نمونه‌های واقعی ما',
        proofText: 'ویدیوها و آموزش‌های مصطفی امیری رو می‌تونی مستقیم تو یوتیوب @mostafa.amirii ببینی.',
        primaryAction: { type: 'consult', label: 'مشاوره ویدیو و آموزش تیم' },
        secondaryAction: { type: 'link', href: './service.html?id=content-studio', label: 'توضیحات بیشتر', external: false },
        prefill: 'سلام! برای ساخت ویدیوی تبلیغاتی یا آموزش عملی هوش مصنوعی به تیممون می‌خوام مشورت بگیرم.',
      },
    },
  },

  en: {
    meta: {
      title: 'HooshYar AI | Practical AI Automation & Solutions for Business',
      description:
        'HooshYar AI by Mostafa Amiri: Intelligent Telegram Assistants, Business Automation, HooshAva 3D Voice Assistant, AI Creative Studio & practical team training.',
    },
    a11y: {
      skip: 'Skip to main content',
      soundOff: 'Enable ambient sound (optional)',
      soundOn: 'Mute ambient sound',
      themeToDark: 'Switch to dark mode',
      themeToLight: 'Switch to light mode',
      menuOpen: 'Open menu',
      menuClose: 'Close menu',
      close: 'Close',
    },
    brand: 'HooshYar AI',
    nav: {
      home: 'Home',
      solutions: 'Solutions',
      shop: 'AI Store',
      advisor: 'AI Job Advisor',
      cases: 'Case Studies',
      pricing: 'Pricing',
      journal: 'Journal',
      consultation: 'Consultation',
      liveShortcut: 'Try HooshAva Live',
      allServices: 'All Solutions',
    },
    mobileMenu: {
      pages: 'Navigation',
      floors: 'Explore Covers',
      telegram: 'Telegram Bot @hoshyar_helpbot',
    },
    hero: {
      splitStartTop: 'Automate Your',
      splitStartBig: 'WORK',
      splitEndTop: 'Scale Your',
      splitEndBig: 'WORLD',
      eyebrow: 'Next-Gen Business AI',
      title: 'Put AI to Work for Your Business.',
      slogan: 'Less busywork. Smarter 24/7 operations.',
      primaryCta: 'Explore Solutions',
      secondaryCta: 'Try HooshAva Live',
      trustTitle: 'Live Telegram Bot',
      trustSub: 'Test @hoshyar_helpbot directly today',
      p1: '24/7 AI',
      p2: 'Automation',
      p3: '3D Voice',
      featuredLabel: 'Featured Solution',
      featuredTitle: 'Telegram AI Assistant',
      featuredSub: 'Replies, orders & manager hub',
      featuredPrice: 'Explore Details',
    },
    heroStore: {
      splitStartTop: 'Fill Your AI',
      splitStartBig: 'TOOLBOX',
      splitEndTop: 'Premium AI',
      splitEndBig: 'ACCOUNTS',
      eyebrow: 'Buy AI Tools & Subscriptions',
      title: 'Fill Your AI Toolbox!',
      slogan: 'ChatGPT Plus, Gemini, Claude, Cursor, Veo 3 & 37+ pro tools — browse our store, pick your tools, and work 10x faster.',
      primaryCta: 'Explore AI Store',
      secondaryCta: 'Order via Telegram',
      trustTitle: 'Not sure which AI fits your job?',
      trustSub: 'Enter your profession for an instant AI recommendation',
      p1: '37+ AI Tools',
      p2: 'Telegram Care',
      p3: 'Live Pricing',
      featuredLabel: 'HooshYar AI Store',
      featuredTitle: 'Pro AI Toolbox',
      featuredSub: 'Direct Telegram support & instant ordering',
      featuredPrice: 'Browse Store →',
    },
    heroSwitcher: {
      tab0: '01 Business AI',
      tab1: '02 AI Tools Store',
    },
    covers: {
      eyebrow: 'Interactive Solutions',
      title: 'Tap Any Cover.',
      slogan: 'Short, visual, and ready to test.',
    },
    floor5: {
      kicker: 'Next Steps',
      title: "Let's Build Your Next Workflow",
      slogan: 'One free call. Clear AI roadmap.',
      cta: 'Book a Free Consultation',
      tgCta: 'Test @hoshyar_helpbot',
    },
    footer: {
      contactPage: 'Contact',
      classic: 'Classic View',
      copy: 'HooshYar AI — Founded by Mostafa Amiri',
    },
    coverUi: {
      tapCue: 'Tap for details & preview',
      videoSlotLabel: '20–45s Walkthrough Slot Ready',
      videoSlotNote: 'Short walkthrough clip plays here on click (zero autoplay sound).',
    },
    modal: {
      kicker: 'Free Strategy Session',
      title: 'Book a Free Consultation',
      sub: 'Your request goes straight to Mostafa Amiri’s Telegram desk. We reply within one business day.',
      name: 'Your Name',
      namePh: 'e.g., Daniel Carter',
      company: 'Company Name',
      companyPh: 'e.g., Northline Manufacturing',
      size: 'Team Size',
      sizeOptions: [
        { value: '1-15', label: '1 – 15 people' },
        { value: '16-50', label: '16 – 50 people' },
        { value: '51-150', label: '51 – 150 people' },
        { value: '151-500', label: '150+ people' },
      ],
      contact: 'Phone or Email',
      contactPh: 'name@company.com',
      challenge: 'Which workflow should we focus on?',
      challengePh: 'e.g., Automating customer enquiries and order summaries in Telegram...',
      submit: 'Request Free Consultation',
      sending: 'Sending request...',
      ok: 'Request logged (Ref: {ref}). We will follow up shortly.',
      errRequired: 'Please enter your name, company, valid phone or email, and a short note (10+ characters).',
      errNet: 'Unable to reach server right now. Please message @hoshyar_helpbot on Telegram.',
    },
    stations: {
      1: {
        num: '01',
        floorLabel: 'Section 01',
        shortTitle: 'Telegram AI',
        title: 'Intelligent Telegram Assistant',
        slogan: 'Support, orders, reports. One bot.',
        badge: 'Live Bot',
        cover: './assets/studio/cover-01-telegram.webp',
        duration: '0:35',
        videoSrc: '',
        summary: 'Handle customer enquiries, manage orders and keep your team informed in one place.',
        priceTag: 'Custom scope · Iran plans from 18M Toman',
        benefits: [
          '24/7 voice and text customer replies trained on your catalog',
          'Structured order capture and instant reporting inside Telegram',
          'Optional Telegram Mini App for clean service discovery',
        ],
        proofTag: 'Live Production System',
        proofText: 'Message @hoshyar_helpbot today to test voice and text conversational quality first-hand.',
        primaryAction: { type: 'consult', label: 'Request a Walkthrough' },
        secondaryAction: { type: 'link', href: 'https://t.me/hoshyar_helpbot', label: 'Test @hoshyar_helpbot', external: true },
        prefill: 'Interested in an Intelligent Telegram Assistant and management workflow.',
      },
      2: {
        num: '02',
        floorLabel: 'Section 02',
        shortTitle: 'Automation',
        title: 'Business Automation',
        slogan: 'Zero copy-paste. Automated daily flow.',
        badge: '',
        cover: './assets/studio/cover-02-automation.webp',
        duration: '0:30',
        videoSrc: '',
        summary: 'Automate repetitive tasks, order tracking and business reporting around your existing tools.',
        priceTag: '',
        benefits: [
          'Connect orders, stock and follow-ups without manual re-entry',
          'Automated daily and weekly executive summaries on schedule',
          'Built around current workflows with minimal disruption',
        ],
        proofTag: 'Operational Scenarios',
        proofText: 'Review illustrative before-and-after workflow models and our estimator on Case Studies.',
        primaryAction: { type: 'consult', label: 'Audit Your Workflows' },
        secondaryAction: { type: 'link', href: './service.html?id=automation', label: 'Full Service Details', external: false },
        prefill: 'Interested in automating repetitive tasks, order tracking and reporting.',
      },
      3: {
        num: '03',
        floorLabel: 'Section 03',
        shortTitle: 'HooshAva 3D',
        title: 'HooshAva — AI Voice Assistant',
        slogan: 'Live 3D voice for your site.',
        badge: 'Try Live',
        cover: './assets/studio/cover-03-voice.webp',
        duration: '0:25',
        videoSrc: '',
        summary: 'Give your website an interactive 3D voice assistant that speaks with your customers.',
        priceTag: '',
        benefits: [
          'Real-time voice conversations in English and Persian in-browser',
          'Answers questions and routes leads to Telegram or CRM',
          'Tailored to your brand voice and product knowledge',
        ],
        proofTag: 'Live Browser Demo',
        proofText: 'Launch HooshAva directly in your browser right now—no downloads required.',
        liveQuickCta: 'Try Live',
        primaryAction: { type: 'link', href: './live-demo.html', label: 'Try HooshAva Live', external: false },
        secondaryAction: { type: 'consult', label: 'Request Custom Setup' },
        prefill: 'Interested in deploying HooshAva 3D AI Voice Assistant on our website.',
      },
      4: {
        num: '04',
        floorLabel: 'Section 04',
        shortTitle: 'Studio & Training',
        title: 'AI Creative Studio & Training',
        slogan: 'Sharp brand videos. AI-ready teams.',
        badge: '',
        cover: './assets/studio/cover-04-studio.webp',
        duration: '0:40',
        videoSrc: '',
        summary: 'Create promotional videos and equip your team with practical AI skills.',
        priceTag: '',
        benefits: [
          'Promotional product videos and consistent AI campaign visuals',
          'Hands-on workshops for leadership, sales and operations',
          'Clear playbooks for daily AI adoption across teams',
        ],
        proofTag: 'Published Video Portfolio',
        proofText: 'Watch real published video production and walkthroughs on YouTube @mostafa.amirii.',
        primaryAction: { type: 'consult', label: 'Discuss Studio & Training' },
        secondaryAction: { type: 'link', href: './service.html?id=content-studio', label: 'Full Service Details', external: false },
        prefill: 'Interested in AI Creative Studio video production or practical team training.',
      },
    },
  },
};

// Lightweight Visit Tracking (skipped on localhost)
(function trackVisit() {
  const host = window.location.hostname || '';
  if (host === 'localhost' || host === '127.0.0.1' || host === '') return;
  fetch(`${WORKER_BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page: 'home' }),
    keepalive: true,
  }).catch(() => {});
})();

function detectInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang');
    if (q === 'en' || q === 'fa') return q;
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'fa') return saved;
  } catch {}
  return 'fa';
}

function detectInitialTheme() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('theme');
    if (q === 'dark' || q === 'light') return q;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  return 'light';
}

let currentLang = detectInitialLang();
let currentTheme = detectInitialTheme();
let currentFloorIndex = 0;
let soundOn = false;
let activeDetailFloor = 1;

const canvas = document.getElementById('webgl-canvas');
const themeColorMeta = document.getElementById('theme-color-meta');
const themeToggle = document.getElementById('theme-toggle');
const soundToggle = document.getElementById('sound-toggle');
const langBtns = Array.from(document.querySelectorAll('.lang-btn[data-lang]'));

const railBeam = document.getElementById('rail-beam');
const railButtonsWrap = document.getElementById('rail-buttons');
const solutionsMenuList = document.getElementById('solutions-menu-list');
const solutionsTrigger = document.getElementById('solutions-trigger');
const solutionsMenu = document.getElementById('solutions-menu');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileDrawer = document.getElementById('mobile-drawer');
const mobileFloorJumps = document.getElementById('mobile-floor-jumps');
const mobileConsultBtn = document.getElementById('mobile-consult-btn');
const heroExploreBtn = document.getElementById('hero-explore-btn');
const heroFeaturedCard = document.getElementById('hero-featured-card');
const heroPurpleStage = document.getElementById('hero-purple-stage');
const heroCenterpiece = document.getElementById('hero-centerpiece');

const detailModal = document.getElementById('detail-modal');
const detailClose = document.getElementById('detail-close');
const detailNum = document.getElementById('detail-num');
const detailFloorLabel = document.getElementById('detail-floor-label');
const detailMediaStage = document.getElementById('detail-media-stage');
const detailTitle = document.getElementById('detail-title');
const detailPrice = document.getElementById('detail-price');
const detailSummary = document.getElementById('detail-summary');
const detailBenefits = document.getElementById('detail-benefits');
const detailProofTag = document.getElementById('detail-proof-tag');
const detailProofText = document.getElementById('detail-proof-text');
const detailActions = document.getElementById('detail-actions');

const consultModal = document.getElementById('consult-modal');
const openConsultBtn = document.getElementById('open-consult-btn');
const portalConsultBtn = document.getElementById('portal-consult-btn');
const modalClose = document.getElementById('modal-close');
const consultForm = document.getElementById('v2-consult-form');
const fName = document.getElementById('f-name');
const fCompany = document.getElementById('f-company');
const fSize = document.getElementById('f-size');
const fContact = document.getElementById('f-contact');
const fChallenge = document.getElementById('f-challenge');
const fSubmit = document.getElementById('f-submit');
const fStatus = document.getElementById('f-status');

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : null), obj);
}

function closeSolutionsMenu() {
  if (!solutionsMenu || !solutionsTrigger) return;
  solutionsMenu.hidden = true;
  solutionsTrigger.setAttribute('aria-expanded', 'false');
}

function closeMobileDrawer() {
  if (!mobileDrawer || !mobileMenuBtn) return;
  mobileDrawer.hidden = true;
  mobileMenuBtn.setAttribute('aria-expanded', 'false');
  mobileMenuBtn.setAttribute('aria-label', COPY[currentLang].a11y.menuOpen);
}

function jumpToFloor(floorIdx) {
  const meta = FLOOR_META[floorIdx];
  if (!meta) return;
  closeSolutionsMenu();
  closeMobileDrawer();
  const targetId = floorIdx === 1 ? 'solutions' : meta.id;
  const el = document.getElementById(targetId) || document.getElementById(meta.id);
  if (el) {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  }
}

// Desktop Vertical Rail Buttons
const railButtons = [];
FLOOR_META.forEach((fl, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `rail-btn${idx === 0 ? ' is-active' : ''}`;
  btn.textContent = fl.code;
  btn.dataset.floorIdx = String(idx);
  btn.addEventListener('click', () => jumpToFloor(idx));
  railButtonsWrap.appendChild(btn);
  railButtons.push(btn);
});

// Draggable Concierge Robot with Floor-Aware Placards
const guideBot = createTowerGuideBot({
  onJumpFloor(idx) {
    jumpToFloor(idx);
  },
  onOpenDetail(idx) {
    openDetailModal(idx);
  },
  onOpenConsult() {
    openConsultModal('');
  },
});

function syncBotModalState() {
  const anyOpen = (detailModal && !detailModal.hidden) || (consultModal && !consultModal.hidden);
  guideBot.setModalOpen(anyOpen);
}

// Subtle Peripheral 3D Studio Engine (Light & Dark Mode Aware)
const sceneApi = createHooshYar3DScene(canvas, {
  onFallback() {
    document.body.classList.add('webgl-fallback');
  },
  onTelemetry({ scroll, floorIndex }) {
    currentFloorIndex = floorIndex;
    if (railBeam) {
      railBeam.style.height = `${Math.max(14, Math.round(scroll * 100))}%`;
    }
    railButtons.forEach((b, i) => {
      const active = i === floorIndex;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-current', active ? 'step' : 'false');
    });
    guideBot.setFloor(floorIndex);
  },
});

function syncScrollToScene() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  sceneApi.setScrollProgress(progress);
}

window.addEventListener('scroll', syncScrollToScene, { passive: true });
window.addEventListener('resize', syncScrollToScene);
syncScrollToScene();

// Subtle 3D Parallax on Hero Pop-Out Robot
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if (heroPurpleStage && heroCenterpiece && !prefersReducedMotion.matches) {
  heroPurpleStage.addEventListener('pointermove', (e) => {
    if (window.innerWidth <= 1060) return;
    const rect = heroPurpleStage.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    heroCenterpiece.style.transform = `translate3d(${(nx * 10).toFixed(1)}px, ${(ny * 6).toFixed(1)}px, 0) rotateY(${(nx * 5).toFixed(2)}deg)`;
  });
  heroPurpleStage.addEventListener('pointerleave', () => {
    heroCenterpiece.style.transform = '';
  });
}

// ==========================================================================
// Light / Dark Theme Switcher (Default: Light Porcelain & Velvet Lavender)
// ==========================================================================
function applyTheme(theme) {
  currentTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = currentTheme;
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', currentTheme === 'dark' ? '#0F0E17' : '#F6F5FA');
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
  } catch {}
  if (themeToggle) {
    const isDark = currentTheme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    const lbl = isDark ? COPY[currentLang].a11y.themeToLight : COPY[currentLang].a11y.themeToDark;
    themeToggle.setAttribute('aria-label', lbl);
    themeToggle.title = lbl;
  }
  sceneApi.setTheme(currentTheme);
}

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
  });
}

// Global Click Delegation
document.addEventListener('click', (e) => {
  const jumpEl = e.target instanceof Element ? e.target.closest('[data-floor-jump]') : null;
  if (jumpEl) {
    e.preventDefault();
    const idx = parseInt(jumpEl.getAttribute('data-floor-jump') || '0', 10);
    jumpToFloor(idx);
    return;
  }

  if (solutionsMenu && !solutionsMenu.hidden) {
    const inside = e.target instanceof Element && e.target.closest('#solutions-dropdown');
    if (!inside) closeSolutionsMenu();
  }
});

if (solutionsTrigger) {
  solutionsTrigger.addEventListener('click', () => {
    const nextOpen = solutionsMenu.hidden;
    solutionsMenu.hidden = !nextOpen;
    solutionsTrigger.setAttribute('aria-expanded', String(nextOpen));
  });
}

if (mobileMenuBtn) {
  mobileMenuBtn.addEventListener('click', () => {
    const nextOpen = mobileDrawer.hidden;
    mobileDrawer.hidden = !nextOpen;
    mobileMenuBtn.setAttribute('aria-expanded', String(nextOpen));
    mobileMenuBtn.setAttribute(
      'aria-label',
      nextOpen ? COPY[currentLang].a11y.menuClose : COPY[currentLang].a11y.menuOpen
    );
  });
}

if (heroExploreBtn) {
  heroExploreBtn.addEventListener('click', () => jumpToFloor(1));
}

if (heroFeaturedCard) {
  heroFeaturedCard.addEventListener('click', () => openDetailModal(1));
}

// ==========================================================================
// Strictly User-Opt-In Ambient Sound (ZERO autoplay / scroll-unlock)
// ==========================================================================
let bgMusic = null;

function updateSoundUI() {
  if (!soundToggle) return;
  soundToggle.setAttribute('aria-pressed', String(soundOn));
  const label = soundOn ? COPY[currentLang].a11y.soundOn : COPY[currentLang].a11y.soundOff;
  soundToggle.setAttribute('aria-label', label);
  soundToggle.title = label;
}

if (soundToggle) {
  soundToggle.addEventListener('click', () => {
    if (!bgMusic) {
      bgMusic = new Audio(BG_MUSIC_SRC);
      bgMusic.loop = true;
      bgMusic.preload = 'none';
      bgMusic.volume = 0.24;
    }
    if (soundOn) {
      bgMusic.pause();
      soundOn = false;
      updateSoundUI();
    } else {
      const p = bgMusic.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          soundOn = true;
          updateSoundUI();
        }).catch(() => {
          soundOn = false;
          updateSoundUI();
        });
      } else {
        soundOn = true;
        updateSoundUI();
      }
    }
  });
}

// ==========================================================================
// Render Interactive 3D Tilt Visual Cover Cards & Navigation Lists
// ==========================================================================
function attach3DTilt(cardEl) {
  if (prefersReducedMotion.matches || window.matchMedia('(pointer: coarse)').matches) return;
  cardEl.addEventListener('pointermove', (e) => {
    const rect = cardEl.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    cardEl.style.transform = `translateY(-5px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
  });
  cardEl.addEventListener('pointerleave', () => {
    cardEl.style.transform = '';
  });
}

function renderVisualNavigation(dict) {
  const floors = [1, 2, 3, 4];

  if (solutionsMenuList) {
    solutionsMenuList.innerHTML = floors
      .map((idx) => {
        const st = dict.stations[idx];
        return `
          <button type="button" class="popover-item" data-floor-jump="${idx}">
            <img class="popover-item-thumb" src="${st.cover}" alt="" loading="lazy" />
            <span class="popover-item-copy">
              <strong>${st.title}</strong>
              <small>${st.slogan}</small>
            </span>
          </button>
        `;
      })
      .join('');
  }

  if (mobileFloorJumps) {
    mobileFloorJumps.innerHTML = floors
      .map((idx) => {
        const st = dict.stations[idx];
        return `
          <button type="button" class="mobile-floor-btn" data-floor-jump="${idx}">
            <span class="mono-num">${st.num}</span>
            <span>${st.title}</span>
          </button>
        `;
      })
      .join('');
  }

  railButtons.forEach((btn, idx) => {
    if (idx === 0) btn.title = dict.nav.home;
    else if (idx === 5) btn.title = dict.floor5.title;
    else if (dict.stations[idx]) btn.title = dict.stations[idx].title;
    btn.setAttribute('aria-label', btn.title);
  });
}

function renderFloorCoverCards(dict) {
  const arrow = currentLang === 'fa' ? '←' : '→';

  document.querySelectorAll('[data-station-card]').forEach((slot) => {
    const idx = parseInt(slot.getAttribute('data-station-card'), 10);
    const st = dict.stations[idx];
    if (!st) return;

    slot.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'cover-portal-card';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cover-trigger';
    trigger.setAttribute('data-open-detail', String(idx));
    trigger.innerHTML = `
      <div class="cover-media">
        <img src="${st.cover}" alt="${st.title}" loading="lazy" decoding="async" />
        <div class="cover-top-badges">
          <span class="cover-floor-pill mono-num">${st.num}</span>
          ${st.badge ? `<span class="cover-accent-pill">${st.badge}</span>` : ''}
        </div>
      </div>
      <div class="cover-content">
        <h3 class="cover-title">${st.title}</h3>
        <p class="cover-slogan">${st.slogan}</p>
        <div class="cover-foot">
          <span class="cover-tap-cue">${dict.coverUi.tapCue} ${arrow}</span>
          <span class="mono-num" style="color: var(--ink-muted);">${st.duration}</span>
        </div>
      </div>
    `;
    trigger.addEventListener('click', () => openDetailModal(idx));
    card.appendChild(trigger);

    if (st.liveQuickCta) {
      const foot = trigger.querySelector('.cover-foot');
      if (foot) {
        const durEl = foot.querySelector('.mono-num');
        if (durEl) durEl.remove();
        const liveA = document.createElement('a');
        liveA.href = './live-demo.html';
        liveA.className = 'cover-live-btn';
        liveA.textContent = st.liveQuickCta;
        liveA.addEventListener('click', (ev) => ev.stopPropagation());
        foot.appendChild(liveA);
      }
    }

    card.addEventListener('pointerenter', () => guideBot.setFloor(idx));
    attach3DTilt(card);
    slot.appendChild(card);
  });
}

// ==========================================================================
// Rich Tap-to-Open Section Detail Sheet
// ==========================================================================
function openDetailModal(floorIdx) {
  const dict = COPY[currentLang];
  const st = dict.stations[floorIdx];
  if (!st || !detailModal) return;

  activeDetailFloor = floorIdx;

  detailNum.textContent = st.num;
  detailFloorLabel.textContent = st.floorLabel;
  detailTitle.textContent = st.title;
  detailSummary.textContent = st.summary;

  if (st.priceTag) {
    detailPrice.textContent = st.priceTag;
    detailPrice.hidden = false;
  } else {
    detailPrice.hidden = true;
  }

  detailMediaStage.innerHTML = '';
  if (st.videoSrc) {
    const vid = document.createElement('video');
    vid.controls = true;
    vid.playsInline = true;
    vid.preload = 'metadata';
    vid.poster = st.cover;
    const src = document.createElement('source');
    src.src = st.videoSrc;
    src.type = 'video/mp4';
    vid.appendChild(src);
    detailMediaStage.appendChild(vid);
  } else {
    const img = document.createElement('img');
    img.src = st.cover;
    img.alt = st.title;
    detailMediaStage.appendChild(img);

    const overlay = document.createElement('div');
    overlay.className = 'detail-video-overlay';
    overlay.innerHTML = `
      <span class="video-pill-row">
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <polygon points="7 4 20 12 7 20 7 4" />
        </svg>
        <span>${dict.coverUi.videoSlotLabel}</span>
        <span class="mono-num">${st.duration}</span>
      </span>
      <p>${dict.coverUi.videoSlotNote}</p>
    `;
    detailMediaStage.appendChild(overlay);
  }

  detailBenefits.innerHTML = '';
  st.benefits.slice(0, 3).forEach((b) => {
    const li = document.createElement('li');
    li.textContent = b;
    detailBenefits.appendChild(li);
  });

  detailProofTag.textContent = st.proofTag;
  detailProofText.textContent = st.proofText;

  detailActions.innerHTML = '';
  if (st.primaryAction.type === 'link') {
    const a = document.createElement('a');
    a.href = st.primaryAction.href;
    a.className = 'pill-btn-dark';
    a.textContent = st.primaryAction.label;
    if (st.primaryAction.external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    detailActions.appendChild(a);
  } else {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill-btn-dark';
    b.textContent = st.primaryAction.label;
    b.addEventListener('click', () => {
      closeDetailModal();
      openConsultModal(st.prefill);
    });
    detailActions.appendChild(b);
  }

  if (st.secondaryAction) {
    if (st.secondaryAction.type === 'consult') {
      const b2 = document.createElement('button');
      b2.type = 'button';
      b2.className = 'pill-btn-outline';
      b2.textContent = st.secondaryAction.label;
      b2.addEventListener('click', () => {
        closeDetailModal();
        openConsultModal(st.prefill);
      });
      detailActions.appendChild(b2);
    } else {
      const a2 = document.createElement('a');
      a2.href = st.secondaryAction.href;
      a2.className = 'pill-btn-outline';
      a2.textContent = st.secondaryAction.label;
      if (st.secondaryAction.external) {
        a2.target = '_blank';
        a2.rel = 'noopener noreferrer';
      }
      detailActions.appendChild(a2);
    }
  }

  detailModal.hidden = false;
  syncBotModalState();
  setTimeout(() => detailClose && detailClose.focus(), 30);
}

function closeDetailModal() {
  if (!detailModal) return;
  const vid = detailMediaStage.querySelector('video');
  if (vid) vid.pause();
  detailModal.hidden = true;
  syncBotModalState();
}

if (detailClose) detailClose.addEventListener('click', closeDetailModal);
if (detailModal) {
  detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) closeDetailModal();
  });
}

// ==========================================================================
// Bilingual FA <-> EN Switcher (Preserves Scroll Position & Syncs Theme/UI)
// ==========================================================================
function applyLanguage(lang, preserveScroll = false) {
  const prevScrollY = window.scrollY;

  currentLang = lang;
  const dir = lang === 'fa' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;

  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}

  const dict = COPY[lang];
  document.title = dict.meta.title;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', dict.meta.description);

  if (modalClose) modalClose.setAttribute('aria-label', dict.a11y.close);
  if (detailClose) detailClose.setAttribute('aria-label', dict.a11y.close);

  langBtns.forEach((btn) => {
    const active = btn.dataset.lang === lang;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = getNestedValue(dict, key);
    if (typeof val === 'string') {
      el.textContent = val;
    }
  });

  if (fName) fName.placeholder = dict.modal.namePh;
  if (fCompany) fCompany.placeholder = dict.modal.companyPh;
  if (fContact) fContact.placeholder = dict.modal.contactPh;
  if (fChallenge) fChallenge.placeholder = dict.modal.challengePh;
  if (fSize) {
    const prevVal = fSize.value || '16-50';
    fSize.innerHTML = dict.modal.sizeOptions
      .map((opt) => `<option value="${opt.value}">${opt.label}</option>`)
      .join('');
    fSize.value = prevVal;
  }

  renderVisualNavigation(dict);
  renderFloorCoverCards(dict);
  updateSoundUI();
  applyTheme(currentTheme);
  guideBot.setLanguage(lang);

  if (detailModal && !detailModal.hidden) {
    openDetailModal(activeDetailFloor);
  }

  if (preserveScroll) {
    requestAnimationFrame(() => {
      window.scrollTo({ top: prevScrollY, behavior: 'auto' });
      syncScrollToScene();
    });
  }
}

langBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetLang = btn.dataset.lang;
    if (targetLang && targetLang !== currentLang) {
      applyLanguage(targetLang, true);
    }
  });
});

// ==========================================================================
// Consultation Modal & Client-Side Validation
// ==========================================================================
function openConsultModal(prefillText = '') {
  closeSolutionsMenu();
  closeMobileDrawer();
  if (prefillText && fChallenge) {
    fChallenge.value = prefillText;
  }
  fStatus.hidden = true;
  consultModal.hidden = false;
  syncBotModalState();
  setTimeout(() => fName && fName.focus(), 30);
}

function closeConsultModal() {
  consultModal.hidden = true;
  syncBotModalState();
}

if (openConsultBtn) openConsultBtn.addEventListener('click', () => openConsultModal(''));
if (portalConsultBtn) portalConsultBtn.addEventListener('click', () => openConsultModal(''));
if (mobileConsultBtn) mobileConsultBtn.addEventListener('click', () => openConsultModal(''));
if (modalClose) modalClose.addEventListener('click', closeConsultModal);
if (consultModal) {
  consultModal.addEventListener('click', (e) => {
    if (e.target === consultModal) closeConsultModal();
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!consultModal.hidden) closeConsultModal();
    else if (!detailModal.hidden) closeDetailModal();
    else if (solutionsMenu && !solutionsMenu.hidden) closeSolutionsMenu();
    else if (mobileDrawer && !mobileDrawer.hidden) closeMobileDrawer();
  }
});

consultForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const dict = COPY[currentLang].modal;

  const payload = {
    managerName: fName.value.trim(),
    companyName: fCompany.value.trim(),
    teamSize: fSize.value,
    contact: fContact.value.trim(),
    challenge: fChallenge.value.trim(),
    lang: currentLang,
  };

  if (
    payload.managerName.length < 2 ||
    payload.companyName.length < 2 ||
    payload.contact.length < 6 ||
    payload.challenge.length < 10
  ) {
    fStatus.className = 'f-status is-err';
    fStatus.textContent = dict.errRequired;
    fStatus.hidden = false;
    return;
  }

  fSubmit.disabled = true;
  fStatus.className = 'f-status is-ok';
  fStatus.textContent = dict.sending;
  fStatus.hidden = false;

  try {
    const res = await fetch(WORKER_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.ok === false) throw new Error(`HTTP ${res.status}`);

    fStatus.className = 'f-status is-ok';
    fStatus.textContent = dict.ok.replace('{ref}', body.referenceId || 'OK');
    consultForm.reset();
  } catch (err) {
    console.error('Consultation submit failed:', err);
    fStatus.className = 'f-status is-err';
    fStatus.textContent = dict.errNet;
  } finally {
    fSubmit.disabled = false;
  }
});

// ==========================================================================
// Auto-Switching 2-Slide Hero Banner (Automation <-> AI Tools Store)
// ==========================================================================
let activeHeroSlide = 0;
let heroBannerTimer = null;
const HERO_SLIDE_INTERVAL_MS = 6000;

const heroSlidePanels = document.querySelectorAll('[data-hero-slide]');
const heroRobotLayers = document.querySelectorAll('[data-hero-robot]');
const heroSidePanels = document.querySelectorAll('[data-hero-side]');
const heroBannerTabs = document.querySelectorAll('[data-banner-go]');
const splitStartTop = document.getElementById('hero-split-start-top');
const splitStartBig = document.getElementById('hero-split-start-big');
const splitEndTop = document.getElementById('hero-split-end-top');
const splitEndBig = document.getElementById('hero-split-end-big');

function syncHeroSplitCopy() {
  const dict = activeHeroSlide === 1 ? COPY[currentLang].heroStore : COPY[currentLang].hero;
  if (!dict) return;
  if (splitStartTop) splitStartTop.textContent = dict.splitStartTop;
  if (splitStartBig) splitStartBig.textContent = dict.splitStartBig;
  if (splitEndTop) splitEndTop.textContent = dict.splitEndTop;
  if (splitEndBig) splitEndBig.textContent = dict.splitEndBig;
}

function setHeroSlide(idx) {
  activeHeroSlide = idx % 2;
  if (heroPurpleStage) {
    heroPurpleStage.setAttribute('data-active-slide', String(activeHeroSlide));
  }
  heroSlidePanels.forEach((el) => {
    const on = Number(el.dataset.heroSlide) === activeHeroSlide;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
  });
  heroRobotLayers.forEach((el) => {
    el.classList.toggle('is-active', Number(el.dataset.heroRobot) === activeHeroSlide);
  });
  heroSidePanels.forEach((el) => {
    const on = Number(el.dataset.heroSide) === activeHeroSlide;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
  });
  heroBannerTabs.forEach((btn) => {
    const on = Number(btn.dataset.bannerGo) === activeHeroSlide;
    btn.classList.remove('is-active');
    void btn.offsetWidth; // restart progress bar animation smoothly
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  syncHeroSplitCopy();
}

function startHeroBannerTimer() {
  stopHeroBannerTimer();
  if (heroSlidePanels.length < 2) return;
  heroBannerTimer = setInterval(() => {
    setHeroSlide((activeHeroSlide + 1) % 2);
  }, HERO_SLIDE_INTERVAL_MS);
}

function stopHeroBannerTimer() {
  if (heroBannerTimer) {
    clearInterval(heroBannerTimer);
    heroBannerTimer = null;
  }
}

heroBannerTabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    setHeroSlide(Number(btn.dataset.bannerGo));
    startHeroBannerTimer();
  });
});

if (heroPurpleStage) {
  heroPurpleStage.addEventListener('mouseenter', () => {
    heroPurpleStage.classList.add('is-paused');
    stopHeroBannerTimer();
  });
  heroPurpleStage.addEventListener('mouseleave', () => {
    heroPurpleStage.classList.remove('is-paused');
    startHeroBannerTimer();
  });
}

// Re-sync split header text whenever language buttons are clicked
document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setTimeout(syncHeroSplitCopy, 10);
  });
});

applyTheme(currentTheme);
applyLanguage(currentLang, false);
setHeroSlide(0);
startHeroBannerTimer();
