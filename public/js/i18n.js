import { BRAND_NAME } from './config.js';

export const TRANSLATIONS = {
  fa: {
    meta: {
      title: `${BRAND_NAME.fa} | اتوماتیک‌سازی فرآیندها و آکادمی هوش مصنوعی سازمانی`,
      description:
        'کاهش هزینه‌های عملیاتی و اتوماتیک‌سازی فرآیندهای کسب‌وکار به همراه راه‌اندازی فضای آموزشی اختصاصی برای یادگیری عملی پرسنل.',
    },
    nav: {
      roi: 'محاسبه بازگشت سرمایه',
      comparison: 'قبل و بعد واقعی',
      process: 'مسیر پیاده‌سازی',
      academy: 'آکادمی سازمانی',
      cta: 'جلسه عارضه‌یابی رایگان',
      menuToggle: 'باز کردن منو',
    },
    hero: {
      kicker: 'اتوماتیک‌سازی فرآیندها + آموزش عملی پرسنل',
      headline:
        'عملیات تکراری شرکت را خودکار کنید و تیمی بسازید که واقعاً با هوش مصنوعی کار می‌کند.',
      subheadline:
        'به‌جای معرفی ده‌ها ابزار پراکنده که یک هفته بعد رها می‌شوند، ابتدا گلوگاه‌های پرهزینه سازمان شما را اتوماتیک می‌کنیم و سپس فضای آموزشی اختصاصی روی فرآیندهای واقعی شرکتتان برای پرسنل می‌سازیم.',
      primaryCta: 'درخواست جلسه عارضه‌یابی رایگان',
      secondaryCta: 'محاسبه صرفه‌جویی ماهانه تیم شما',
      proofLabel: 'نتایج میانگین در پروژه‌های اجرایی B2B',
      metrics: [
        { value: '۶۲٪', label: 'کاهش زمان کارهای تکراری و دستی' },
        { value: '۴ هفته', label: 'تا استقرار اولین فرآیند خودکار' },
        { value: '۹۱٪', label: 'نرخ استفاده واقعی پرسنل پس از ۹۰ روز' },
      ],
      boardEyebrow: 'شاخص عملیاتی',
      boardSummaryLabel: 'بازگشت سرمایه هدف',
      boardSummaryValue: 'زیر ۹۰ روز',
      boardTitle: 'گزارش لحظه‌ای بهره‌وری عملیاتی',
      boardSubtitle: 'نمونه خروجی پس از استقرار اتوماسیون و آکادمی داخلی',
      boardRows: [
        { name: 'پاسخ‌گویی و دسته‌بندی تیکت‌ها', delta: '۷۸٪ سریع‌تر', status: 'خودکار', pct: 78 },
        { name: 'تجمیع گزارش فروش و مالی هفتگی', delta: '۱۲ ساعت صرفه‌جویی', status: 'فعال', pct: 86 },
        { name: 'مستندسازی و آنبوردینگ نیروی جدید', delta: '۳ برابر سریع‌تر', status: 'در حال اجرا', pct: 72 },
      ],
      boardFooter: 'اندازه‌گیری‌شده بر اساس KPI عملیاتی هر واحد؛ بدون اختلال در کار روزمره.',
    },
    roi: {
      kicker: 'ماشین‌حساب بازگشت سرمایه عملیاتی',
      title: 'هر ماه چقدر از زمان و هزینه تیم شما صرف کارهای تکراری می‌شود؟',
      subtitle:
        'تعداد پرسنل درگیر کارهای اداری، فروش، مالی یا پشتیبانی و میانگین ساعات تکراری هفتگی هر نفر را تنظیم کنید تا ظرفیت آزادشده واقعی سازمان را ببینید.',
      presetsLabel: 'انتخاب سریع بر اساس ابعاد تیم:',
      presets: [
        { id: 'growth', label: 'تیم در حال رشد (۲۰ نفر)', staff: 20, hours: 7 },
        { id: 'mid', label: 'شرکت متوسط (۵۰ نفر)', staff: 50, hours: 8 },
        { id: 'enterprise', label: 'سازمان بزرگ (۱۲۰ نفر)', staff: 120, hours: 9 },
      ],
      staffLabel: 'تعداد پرسنل درگیر فرآیندها',
      staffUnit: 'نفر',
      hoursLabel: 'ساعت کار تکراری در هفته (به‌ازای هر نفر)',
      hoursUnit: 'ساعت / هفته',
      monthlyHoursLabel: 'ساعت صرفه‌جویی‌شده در ماه',
      monthlyHoursUnit: 'ساعت',
      productivityLabel: 'افزایش بهره‌وری عملیاتی تیم',
      annualHoursLabel: 'ظرفیت آزادشده در سال',
      fteLabel: 'معادل نیروی تمام‌وقت آزادشده',
      fteUnit: 'نفر',
      splitTitle: 'تغییر ترکیب زمان کاری هر نفر در هفته',
      beforeSplitLabel: 'پیش از اتوماسیون (کار تکراری)',
      afterSplitLabel: 'پس از پیاده‌سازی (کار تکراری باقی‌مانده)',
      formulaNote:
        'محاسبه بر مبنای نرخ محافظه‌کارانه ۶۲٪ کاهش زمان در کارهای تکراری پس از اتوماسیون و آموزش عملی پرسنل انجام شده است.',
      applyCta: 'ثبت این برآورد در جلسه عارضه‌یابی رایگان',
    },
    comparison: {
      kicker: 'مقایسه قبل و بعد واقعی',
      title: 'از اتلاف زمان روزانه تا عملیات دقیق و مقیاس‌پذیر',
      subtitle:
        'سه سناریوی واقعی که در اغلب شرکت‌ها بیشترین زمان مدیران و پرسنل را می‌بلعد — و شکل دقیق آن‌ها پس از پیاده‌سازی.',
      beforeBadge: 'قبل از پیاده‌سازی',
      afterBadge: 'بعد از پیاده‌سازی',
      impactLabel: 'نتیجه ملموس',
      scenarios: [
        {
          id: 'support',
          tab: 'پشتیبانی مشتری',
          title: 'پشتیبانی مشتری و مدیریت تیکت‌ها',
          before:
            'پرسنل پشتیبانی روزانه ساعت‌ها صرف پاسخ به سوالات تکراری، دسته‌بندی دستی پیام‌ها در ایمیل و واتساپ، و ارجاع اشتباه به واحد فنی می‌کنند. زمان پاسخ اولیه طولانی و رضایت مشتری وابسته به شلوغی روز است.',
          after:
            'تیکت‌ها به‌صورت خودکار تحلیل، اولویت‌بندی و با اطلاعات CRM تطبیق داده می‌شوند؛ پیش‌نویس پاسخ دقیق آماده است و کارشناسان در آکادمی داخلی یاد گرفته‌اند فقط روی موارد حساس و VIP تمرکز کنند.',
          metrics: [
            { value: '۷۴٪', label: 'کاهش زمان پاسخ اولیه' },
            { value: '۴۵٪', label: 'کاهش بار کاری تکراری تیم' },
          ],
        },
        {
          id: 'finance',
          tab: 'گزارش‌گیری فروش و مالی',
          title: 'گزارش‌گیری فروش، مغایرت‌گیری و داشبورد مدیریت',
          before:
            'پایان هر هفته چند کارشناس با کپی‌کردن فایل‌های اکسل از سیستم‌های جداگانه، گزارش فروش و نقدینگی می‌سازند. خطای انسانی بالاست و مدیرعامل تا دوشنبه هفته بعد تصویر شفاف ندارد.',
          after:
            'داده‌های فروش و مالی به‌صورت خودکار تجمیع، اعتبارسنجی و به گزارش مدیریتی خلاصه و قابل تصمیم‌گیری تبدیل می‌شوند. کارشناسان مالی مهارت تحلیل و کنترل خروجی‌ها را در محیط آموزشی اختصاصی تمرین کرده‌اند.',
          metrics: [
            { value: '۱۴ ساعت', label: 'صرفه‌جویی هفتگی تیم مالی' },
            { value: '۹۹٪', label: 'کاهش خطاهای کپی و ورود داده' },
          ],
        },
        {
          id: 'docs',
          tab: 'مستندسازی و آموزش داخلی',
          title: 'مستندسازی فرآیندها و آنبوردینگ پرسنل جدید',
          before:
            'دانش کلیدی شرکت در ذهن افراد باسابقه مانده است. با ورود هر نیروی جدید یا جابه‌جایی کارمند، مدیران هفته‌ها درگیر آموزش‌های تکراری می‌شوند و خطاهای عملیاتی افزایش می‌یابد.',
          after:
            'فرآیندها، SOPها و پاسخ سوالات رایج به‌صورت زنده مستند و در دستیار دانشی اختصاصی شرکت ساختاردهی می‌شوند. نیروی جدید از روز اول در آکادمی داخلی روی سناریوهای واقعی تمرین می‌کند.',
          metrics: [
            { value: '۳ برابر', label: 'سرعت بیشتر آنبوردینگ نیروها' },
            { value: '۶۵٪', label: 'کاهش وابستگی به افراد کلیدی' },
          ],
        },
      ],
    },
    process: {
      kicker: 'مسیر سه‌مرحله‌ای پیاده‌سازی',
      title: 'رویکرد ساختاریافته؛ از عارضه‌یابی تا استفاده واقعی تیم',
      subtitle:
        'بدون پیچیدگی فنی برای مدیران و بدون اختلال در جریان درآمدی شرکت. هر مرحله خروجی مشخص و قابل اندازه‌گیری دارد.',
      steps: [
        {
          number: '۰۱',
          duration: 'هفته ۱ تا ۲',
          title: 'عارضه‌یابی و اتوماتیک‌سازی فرآیندها',
          description:
            'فرآیندهای پرهزینه و تکراری واحدهای کلیدی را ممیزی می‌کنیم، نقشه ROI می‌کشیم و اولویت‌دارترین جریان‌های کاری را با اتوماسیون امن و پایدار پیاده‌سازی می‌کنیم.',
          deliverables: [
            'نقشه گلوگاه‌ها و برآورد دقیق صرفه‌جویی هر واحد',
            'پیاده‌سازی اتوماسیون روی ابزارها و داده‌های فعلی شرکت',
            'تضمین امنیت داده و کنترل دسترسی سازمانی',
          ],
        },
        {
          number: '۰۲',
          duration: 'هفته ۲ تا ۴',
          title: 'راه‌اندازی فضای آموزشی اختصاصی پرسنل',
          description:
            'به‌جای کلاس‌های تئوری عمومی، یک آکادمی اختصاصی با برند و سناریوهای واقعی شرکت شما می‌سازیم تا هر واحد دقیقاً کاربرد مرتبط با شغل خودش را یاد بگیرد.',
          deliverables: [
            'مسیر یادگیری جداگانه برای فروش، مالی، پشتیبانی و عملیات',
            'کتابخانه قالب‌های آماده و دستورالعمل‌های تاییدشده شرکت',
            'تمرین‌های عملی کوتاه (۲۵ دقیقه‌ای) بدون توقف کار روزانه',
          ],
        },
        {
          number: '۰۳',
          duration: 'هفته ۴ به بعد',
          title: 'پیاده‌سازی عملی، اندازه‌گیری و پشتیبانی',
          description:
            'استقرار را تنها به تحویل پروژه محدود نمی‌کنیم؛ نرخ استفاده پرسنل را رصد می‌کنیم، موانع اجرایی را برطرف می‌کنیم و گزارش شفاف بازگشت سرمایه به مدیریت می‌دهیم.',
          deliverables: [
            'داشبورد پیگیری نرخ پذیرش و استفاده تیم‌ها',
            'جلسات رفع اشکال عملی با سرپرستان واحدها',
            'گزارش ماهانه ساعات صرفه‌جویی‌شده و توسعه فازهای بعدی',
          ],
        },
      ],
    },
    academy: {
      kicker: 'پیش‌نمایش آکادمی سازمانی اختصاصی',
      title: 'پرسنل شما روی فرآیندهای واقعی شرکت یاد می‌گیرند، نه مثال‌های تئوری',
      subtitle:
        'بزرگ‌ترین دلیل شکست پروژه‌های هوش مصنوعی در شرکت‌ها، رها شدن ابزارها توسط تیم است. فضای آموزشی اختصاصی ما طوری طراحی شده که یادگیری در دل کار روزانه و بدون افت راندمان اتفاق بیفتد.',
      pillars: [
        {
          title: 'جلسات عملی ۲۵ دقیقه‌ای',
          desc: 'میکروماژول‌های کاربردی که در تایم‌های خالی هفته انجام می‌شوند و نظم کاری تیم را به هم نمی‌زنند.',
        },
        {
          title: 'مبتنی بر فایل‌ها و قوانین خودتان',
          desc: 'همه تمرین‌ها با نمونه قراردادها، تیکت‌ها و گزارش‌های واقعی سازمان شما طراحی می‌شود.',
        },
        {
          title: 'قابل رصد برای مدیران',
          desc: 'مشاهده دقیق اینکه کدام واحدها مهارت‌ها را در کار روزانه به کار بسته‌اند و کجا نیاز به همراهی بیشتر است.',
        },
      ],
      workspaceHeader: 'فضای آموزشی اختصاصی شرکت شما',
      workspaceTag: 'نمونه محیط داخلی آکادمی',
      tracksLabel: 'مسیر یادگیری واحد را انتخاب کنید:',
      tracks: [
        {
          id: 'ops',
          label: 'عملیات و پشتیبانی',
          role: 'سرپرستان عملیات و کارشناسان پشتیبانی',
          completion: '۸۸٪ تکمیل در ۳ هفته',
          progressPct: 88,
          timePerWeek: '۵۰ دقیقه در هفته',
          modules: [
            {
              step: 'گام ۱',
              title: 'استانداردسازی پاسخ‌های مشتری با لحن برند',
              duration: '۲۰ دقیقه',
              output: 'خروجی: ۱۵ الگوی پاسخ تاییدشده برای تیکت‌های پرتکرار',
            },
            {
              step: 'گام ۲',
              title: 'خلاصه‌سازی و ارجاع هوشمند شکایات و درخواست‌ها',
              duration: '۲۵ دقیقه',
              output: 'خروجی: چک‌لیست دسته‌بندی خودکار با خطای زیر ۲٪',
            },
            {
              step: 'گام ۳',
              title: 'تبدیل جلسات هفتگی واحد به تسک‌های قابل پیگیری',
              duration: '۲۵ دقیقه',
              output: 'خروجی: جریان خودکار ثبت صورت‌جلسه و پیگیری مسئولان',
            },
          ],
        },
        {
          id: 'sales',
          label: 'فروش و توسعه بازار',
          role: 'مدیران فروش و کارشناسان B2B',
          completion: '۹۳٪ تکمیل در ۳ هفته',
          progressPct: 93,
          timePerWeek: '۴۵ دقیقه در هفته',
          modules: [
            {
              step: 'گام ۱',
              title: 'آماده‌سازی سریع پرونده شناخت مشتری پیش از جلسه',
              duration: '۲۰ دقیقه',
              output: 'خروجی: خلاصه تحلیلی مشتری در کمتر از ۳ دقیقه',
            },
            {
              step: 'گام ۲',
              title: 'شخصی‌سازی پروپوزال و ایمیل‌های پیگیری پس از مذاکره',
              duration: '۲۵ دقیقه',
              output: 'خروجی: ساختار پروپوزال سریع منطبق با نیاز هر مشتری',
            },
            {
              step: 'گام ۳',
              title: 'تحلیل مکالمات فروش و شناسایی دلایل ریزش سرنخ‌ها',
              duration: '۲۵ دقیقه',
              output: 'خروجی: گزارش هفتگی موانع فروش برای مدیر واحد',
            },
          ],
        },
        {
          id: 'finance',
          label: 'مالی و گزارش‌گیری',
          role: 'کارشناسان مالی، اداری و تحلیل‌گران',
          completion: '۹۰٪ تکمیل در ۴ هفته',
          progressPct: 90,
          timePerWeek: '۵۵ دقیقه در هفته',
          modules: [
            {
              step: 'گام ۱',
              title: 'پاک‌سازی و یکپارچه‌سازی خودکار فایل‌های اکسل و فاکتورها',
              duration: '۲۵ دقیقه',
              output: 'خروجی: حذف کارهای تکراری ورود و تطبیق داده',
            },
            {
              step: 'گام ۲',
              title: 'ساخت خلاصه مدیریتی از گزارش‌های ماهانه و انحراف بودجه',
              duration: '۳۰ دقیقه',
              output: 'خروجی: گزارش یک‌صفحه‌ای شفاف برای جلسه هیئت‌مدیره',
            },
            {
              step: 'گام ۳',
              title: 'قوانین امنیت داده و حریم محرمانگی در کار با ابزارهای هوشمند',
              duration: '۲۰ دقیقه',
              output: 'خروجی: تاییدیه پایبندی تیم به پروتکل امنیتی شرکت',
            },
          ],
        },
      ],
    },
    form: {
      kicker: 'شروع با یک تصمیم کم‌ریسک',
      title: 'درخواست جلسه عارضه‌یابی رایگان (۳۰ دقیقه‌ای)',
      subtitle:
        'در این جلسه اختصاصی با مدیرعامل یا مدیر عملیات، ۲ تا ۳ فرآیند با بالاترین بازگشت سرمایه در شرکت شما را شناسایی و نقشه اجرایی اولیه را بدون هیچ تعهدی ارائه می‌کنیم.',
      guarantees: [
        'تحلیل اختصاصی بر اساس ساختار واقعی شرکت شما (بدون ارائه کلیشه‌ای)',
        'برآورد شفاف زمان اجرا، صرفه‌جویی ماهانه و نیازهای آموزشی تیم',
        'محرمانگی کامل اطلاعات سازمانی و فرآیندهای داخلی',
      ],
      agendaHeading: 'ساختار جلسه عارضه‌یابی ۳۰ دقیقه‌ای',
      agendaItems: [
        { time: 'دقیقه ۱ تا ۱۰', text: 'مرور سریع گلوگاه‌های عملیاتی و ابزارهای فعلی' },
        { time: 'دقیقه ۱۰ تا ۲۰', text: 'انتخاب ۲ فرآیند اولویت‌دار با بیشترین صرفه‌جویی' },
        { time: 'دقیقه ۲۰ تا ۳۰', text: 'ارائه نقشه راه پیاده‌سازی و ساختار آکادمی تیم' },
      ],
      roiAttachedPrefix: 'برآورد محاسبه‌گر به درخواست شما پیوست شد:',
      roiAttachedTemplate: '{staff} پرسنل · حدود {hours} ساعت صرفه‌جویی ماهانه',
      fields: {
        managerName: 'نام و نام خانوادگی مدیر',
        managerNamePlaceholder: 'مثلاً: علی رضایی',
        companyName: 'نام شرکت یا سازمان',
        companyNamePlaceholder: 'مثلاً: گروه صنعتی سپهر',
        teamSize: 'تعداد پرسنل شرکت',
        teamSizePlaceholder: 'بازه تعداد پرسنل را انتخاب کنید',
        teamSizeOptions: [
          { value: '1-15', label: '۱ تا ۱۵ نفر' },
          { value: '16-50', label: '۱۶ تا ۵۰ نفر' },
          { value: '51-150', label: '۵۱ تا ۱۵۰ نفر' },
          { value: '151-500', label: '۱۵۱ تا ۵۰۰ نفر' },
          { value: '500+', label: 'بیش از ۵۰۰ نفر' },
        ],
        contact: 'شماره تماس یا ایمیل کاری',
        contactPlaceholder: '09123456789 یا ceo@company.ir',
        challenge: 'مهم‌ترین چالش عملیاتی یا فرآیندی که می‌خواهید بهبود دهید',
        challengePlaceholder:
          'به‌اختصار بنویسید کدام بخش بیشترین زمان تیم را می‌گیرد یا چه هدفی از آموزش پرسنل دارید...',
      },
      submit: 'ثبت درخواست جلسه عارضه‌یابی رایگان',
      submitting: 'در حال ثبت درخواست...',
      privacyNote: 'پاسخ‌گویی حداکثر ظرف یک روز کاری برای هماهنگی زمان جلسه.',
      errors: {
        managerName: 'لطفاً نام و نام خانوادگی مدیر را وارد کنید (حداقل ۲ کاراکتر).',
        companyName: 'لطفاً نام شرکت را وارد کنید.',
        teamSize: 'لطفاً بازه تعداد پرسنل را انتخاب کنید.',
        contact: 'لطفاً یک شماره تماس معتبر یا ایمیل کاری وارد کنید.',
        challenge: 'لطفاً چالش اصلی سازمان را حداقل در یک جمله کوتاه (۱۰ کاراکتر) بنویسید.',
        network: 'خطا در ارسال درخواست. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.',
      },
      success: {
        title: 'درخواست جلسه عارضه‌یابی شما با موفقیت ثبت شد',
        body: 'متشکریم {name}. تیم مشاوره اجرایی ما درخواست شرکت «{company}» را بررسی کرده و حداکثر ظرف ۲۴ ساعت کاری برای هماهنگی زمان جلسه با شما تماس می‌گیرد.',
        refLabel: 'کد پیگیری:',
        newRequest: 'ثبت درخواست جدید',
      },
    },
    audio: {
      title: 'موزیک تمرکز Lo-Fi',
      play: 'پخش موزیک پس‌زمینه',
      pause: 'توقف موزیک پس‌زمینه',
      volume: 'تنظیم صدا',
      playingFile: 'در حال پخش',
      playingSynth: 'پخش فضای صوتی Lo-Fi',
      paused: 'متوقف (کلیک برای پخش)',
    },
    footer: {
      tagline:
        'شریک اجرایی اتوماتیک‌سازی فرآیندهای کسب‌وکار و توانمندسازی عملی تیم‌ها با هوش مصنوعی.',
      rights: `© ۱۴۰۵ ${BRAND_NAME.fa}. تمامی حقوق محفوظ است.`,
    },
  },

  en: {
    meta: {
      title: `${BRAND_NAME.en} | B2B AI Process Automation & Enterprise AI Academy`,
      description:
        'Cut operational overhead by automating high-friction business workflows and launching a private AI academy where your team learns on real company processes.',
    },
    nav: {
      roi: 'ROI Calculator',
      comparison: 'Before & After',
      process: 'How It Works',
      academy: 'AI Academy',
      cta: 'Free Diagnostic Session',
      menuToggle: 'Toggle navigation',
    },
    hero: {
      kicker: 'AI Process Automation + Practical Team Enablement',
      headline:
        'Automate repetitive operations and build a team that actually uses AI every day.',
      subheadline:
        'Instead of throwing disconnected AI tools at your staff that get abandoned a week later, we automate your highest-cost operational bottlenecks first—then launch a private training workspace built around your real company workflows.',
      primaryCta: 'Request Free Diagnostic Session',
      secondaryCta: 'Calculate Monthly Team Savings',
      proofLabel: 'Typical executive outcomes across B2B engagements',
      metrics: [
        { value: '62%', label: 'Reduction in repetitive manual hours' },
        { value: '4 Wks', label: 'To first live automated workflow' },
        { value: '91%', label: 'Active staff adoption at day 90' },
      ],
      boardEyebrow: 'Operations Index',
      boardSummaryLabel: 'Target Payback',
      boardSummaryValue: 'Under 90 Days',
      boardTitle: 'Live Operational Efficiency Snapshot',
      boardSubtitle: 'Representative impact after workflow automation & academy rollout',
      boardRows: [
        { name: 'Customer ticket triage & response drafting', delta: '78% faster', status: 'Automated', pct: 78 },
        { name: 'Weekly sales & finance consolidation', delta: '12 hrs saved/wk', status: 'Live', pct: 86 },
        { name: 'SOP documentation & new-hire ramp-up', delta: '3x faster', status: 'Active', pct: 72 },
      ],
      boardFooter: 'Tracked against department-level KPIs with zero disruption to daily revenue operations.',
    },
    roi: {
      kicker: 'Interactive ROI Calculator',
      title: 'How many hours does your team lose to repetitive work every month?',
      subtitle:
        'Adjust your team size and average weekly repetitive workload per employee to estimate reclaimable operational capacity.',
      presetsLabel: 'Quick presets by company stage:',
      presets: [
        { id: 'growth', label: 'Growth Team (20 staff)', staff: 20, hours: 7 },
        { id: 'mid', label: 'Mid-Market (50 staff)', staff: 50, hours: 8 },
        { id: 'enterprise', label: 'Enterprise (120 staff)', staff: 120, hours: 9 },
      ],
      staffLabel: 'Number of operational & office staff',
      staffUnit: 'people',
      hoursLabel: 'Repetitive manual hours / week (per person)',
      hoursUnit: 'hrs / wk',
      monthlyHoursLabel: 'Hours Reclaimed Per Month',
      monthlyHoursUnit: 'hrs',
      productivityLabel: 'Net Team Productivity Lift',
      annualHoursLabel: 'Annual Capacity Unlocked',
      fteLabel: 'Equivalent Full-Time Capacity',
      fteUnit: 'FTEs',
      splitTitle: 'Weekly per-employee focus shift',
      beforeSplitLabel: 'Before automation (repetitive work)',
      afterSplitLabel: 'After rollout (remaining routine)',
      formulaNote:
        'Estimated using a conservative 62% time reduction on repetitive tasks through targeted workflow automation and hands-on team enablement.',
      applyCta: 'Attach This Estimate to My Free Audit',
    },
    comparison: {
      kicker: 'Real Before & After',
      title: 'From daily operational drag to predictable, scalable execution',
      subtitle:
        'Three tangible business scenarios where leadership loses the most time and margin—and how they run after implementation.',
      beforeBadge: 'Before',
      afterBadge: 'After',
      impactLabel: 'Measured Impact',
      scenarios: [
        {
          id: 'support',
          tab: 'Customer Support',
          title: 'Customer Support & Ticket Operations',
          before:
            'Support reps spend hours each day answering recurring questions, manually sorting email and messaging queues, and misrouting escalations. First-response SLA slips whenever volume spikes.',
          after:
            'Incoming tickets are automatically categorized, enriched with CRM context, and paired with policy-checked draft responses. Staff trained inside the private academy focus solely on complex, high-value accounts.',
          metrics: [
            { value: '74%', label: 'Faster first response time' },
            { value: '45%', label: 'Lower repetitive ticket workload' },
          ],
        },
        {
          id: 'finance',
          tab: 'Sales & Finance Reporting',
          title: 'Sales Pipeline, Reconciliation & Executive Reporting',
          before:
            'Every week, analysts copy-paste spreadsheets across disconnected tools to compile sales and cash-flow summaries. Manual errors creep in, and leadership waits until next week for clear numbers.',
          after:
            'Sales and financial feeds are validated, consolidated, and synthesized into decision-ready executive briefs automatically. Finance staff practice exception review and QA directly inside your internal academy.',
          metrics: [
            { value: '14 hrs', label: 'Saved weekly in finance ops' },
            { value: '99%', label: 'Fewer manual copy-paste errors' },
          ],
        },
        {
          id: 'docs',
          tab: 'Documentation & Onboarding',
          title: 'Internal Knowledge & New-Hire Onboarding',
          before:
            'Critical operational know-how lives in senior employees’ heads. Every new hire or role transition pulls managers into weeks of repetitive walkthroughs and creates avoidable execution mistakes.',
          after:
            'SOPs, playbooks, and institutional answers stay structured in a secure internal knowledge assistant. New hires ramp up from day one using guided exercises built on real company scenarios.',
          metrics: [
            { value: '3x', label: 'Faster new-hire ramp time' },
            { value: '65%', label: 'Less key-person dependency' },
          ],
        },
      ],
    },
    process: {
      kicker: '3-Stage Implementation Roadmap',
      title: 'Structured execution from diagnosis to sustained adoption',
      subtitle:
        'Built for busy executives—clear deliverables, measurable ROI, and zero disruption to day-to-day operations.',
      steps: [
        {
          number: '01',
          duration: 'Weeks 1–2',
          title: 'Process Audit & Workflow Automation',
          description:
            'We audit high-friction operations across key departments, quantify ROI per workflow, and deploy reliable automations directly alongside your existing tools.',
          deliverables: [
            'Bottleneck map & department-level ROI forecast',
            'Production automation integrated with current systems',
            'Enterprise data privacy & role-based guardrails',
          ],
        },
        {
          number: '02',
          duration: 'Weeks 2–4',
          title: 'Dedicated Enterprise AI Academy Setup',
          description:
            'Instead of generic workshops, we launch a private training environment branded to your company so each department masters workflows tailored to their exact role.',
          deliverables: [
            'Role-specific tracks for Sales, Finance, Support & Ops',
            'Approved company prompt & workflow playbook library',
            '25-minute micro-labs that fit inside normal workweeks',
          ],
        },
        {
          number: '03',
          duration: 'Week 4 & Ongoing',
          title: 'Hands-On Rollout, Measurement & Support',
          description:
            'We stay accountable past launch—tracking active team adoption, removing operational friction with department leads, and reporting verified hours saved to leadership.',
          deliverables: [
            'Adoption & utilization visibility for leadership',
            'Live troubleshooting clinics with team managers',
            'Monthly ROI reporting & next-phase expansion plan',
          ],
        },
      ],
    },
    academy: {
      kicker: 'Private Enterprise Academy Preview',
      title: 'Your staff learn step-by-step on real company workflows—never generic theory',
      subtitle:
        'Most corporate AI initiatives stall because tools sit unused after kickoff. Our private academy embeds bite-sized practice directly into daily work without slowing teams down.',
      pillars: [
        {
          title: '25-Minute Applied Micro-Labs',
          desc: 'Focused modules designed to fit naturally into each employee’s schedule with zero operational downtime.',
        },
        {
          title: 'Built on Your Real Files & Policies',
          desc: 'Every exercise uses your actual templates, tone of voice, reporting formats, and approval rules.',
        },
        {
          title: 'Executive Adoption Visibility',
          desc: 'See exactly which departments have operationalized new workflows and where targeted coaching is needed.',
        },
      ],
      workspaceHeader: 'Your Company Private AI Workspace',
      workspaceTag: 'Interactive Curriculum Preview',
      tracksLabel: 'Preview a department learning track:',
      tracks: [
        {
          id: 'ops',
          label: 'Operations & Support',
          role: 'Ops Managers & Support Specialists',
          completion: '88% completion in 3 weeks',
          progressPct: 88,
          timePerWeek: '50 min / week',
          modules: [
            {
              step: 'Step 1',
              title: 'Standardizing customer replies with brand tone & policy checks',
              duration: '20 min',
              output: 'Deliverable: 15 approved response workflows for top ticket types',
            },
            {
              step: 'Step 2',
              title: 'Smart triage & escalation briefs for urgent customer issues',
              duration: '25 min',
              output: 'Deliverable: Automated routing checklist with <2% misroutes',
            },
            {
              step: 'Step 3',
              title: 'Turning weekly ops meetings into tracked action plans',
              duration: '25 min',
              output: 'Deliverable: Instant meeting-to-task handoff routine',
            },
          ],
        },
        {
          id: 'sales',
          label: 'Sales & Account Growth',
          role: 'Sales Directors & B2B Account Executives',
          completion: '93% completion in 3 weeks',
          progressPct: 93,
          timePerWeek: '45 min / week',
          modules: [
            {
              step: 'Step 1',
              title: 'Pre-call executive account dossiers in under 3 minutes',
              duration: '20 min',
              output: 'Deliverable: Structured account brief template for every deal',
            },
            {
              step: 'Step 2',
              title: 'Tailored proposals and post-discovery follow-ups',
              duration: '25 min',
              output: 'Deliverable: Rapid proposal workflow aligned with buyer pain points',
            },
            {
              step: 'Step 3',
              title: 'Win/loss call synthesis & objection pattern tracking',
              duration: '25 min',
              output: 'Deliverable: Weekly pipeline friction summary for sales leadership',
            },
          ],
        },
        {
          id: 'finance',
          label: 'Finance & Reporting',
          role: 'Finance Analysts & Admin Leads',
          completion: '90% completion in 4 weeks',
          progressPct: 90,
          timePerWeek: '55 min / week',
          modules: [
            {
              step: 'Step 1',
              title: 'Automated cleanup & reconciliation of recurring spreadsheets',
              duration: '25 min',
              output: 'Deliverable: Eliminates repetitive manual data prep',
            },
            {
              step: 'Step 2',
              title: 'Drafting variance commentary & board-ready monthly briefs',
              duration: '30 min',
              output: 'Deliverable: One-page executive narrative for leadership reviews',
            },
            {
              step: 'Step 3',
              title: 'Data confidentiality & safe AI governance for financial records',
              duration: '20 min',
              output: 'Deliverable: Team sign-off on company security protocol',
            },
          ],
        },
      ],
    },
    form: {
      kicker: 'Start With Zero Friction',
      title: 'Request Your Free 30-Minute Diagnostic Session',
      subtitle:
        'In a focused executive review with your CEO or COO, we pinpoint 2–3 workflows with the highest near-term ROI and share a clear rollout blueprint—no obligation, no generic pitch.',
      guarantees: [
        'Tailored operational review built around your actual team structure',
        'Transparent timeline, projected monthly hours saved & training scope',
        'Strict confidentiality for all internal processes and business data',
      ],
      agendaHeading: 'Inside the 30-minute diagnostic',
      agendaItems: [
        { time: 'Min 0–10', text: 'Rapid audit of current operational bottlenecks & tools' },
        { time: 'Min 10–20', text: 'Prioritize 2 high-leverage automation workflows' },
        { time: 'Min 20–30', text: 'Outline rollout roadmap & private academy tracks' },
      ],
      roiAttachedPrefix: 'ROI estimate attached to your request:',
      roiAttachedTemplate: '{staff} staff · ~{hours} hrs reclaimed / month',
      fields: {
        managerName: 'Executive / Manager Name',
        managerNamePlaceholder: 'e.g., Sarah Alavi',
        companyName: 'Company Name',
        companyNamePlaceholder: 'e.g., Sepehr Industrial Group',
        teamSize: 'Company Team Size',
        teamSizePlaceholder: 'Select team size range',
        teamSizeOptions: [
          { value: '1-15', label: '1 – 15 employees' },
          { value: '16-50', label: '16 – 50 employees' },
          { value: '51-150', label: '51 – 150 employees' },
          { value: '151-500', label: '151 – 500 employees' },
          { value: '500+', label: '500+ employees' },
        ],
        contact: 'Phone Number or Work Email',
        contactPlaceholder: 'e.g., +1 415 555 0192 or ceo@company.com',
        challenge: 'Primary Operational Bottleneck or Goal',
        challengePlaceholder:
          'Briefly describe which workflow consumes the most team time or what you want staff to master...',
      },
      submit: 'Request Free Diagnostic Session',
      submitting: 'Submitting request...',
      privacyNote: 'We respond within one business day to schedule your session.',
      errors: {
        managerName: 'Please enter the manager or executive name (at least 2 characters).',
        companyName: 'Please enter your company name.',
        teamSize: 'Please select your team size range.',
        contact: 'Please enter a valid work email or phone number.',
        challenge: 'Please describe your main challenge (at least 10 characters).',
        network: 'Could not submit right now. Please check your connection and try again.',
      },
      success: {
        title: 'Your Diagnostic Session Request Is Confirmed',
        body: 'Thank you, {name}. Our implementation team has received the inquiry for {company} and will reach out within 24 business hours to schedule your session.',
        refLabel: 'Reference ID:',
        newRequest: 'Submit Another Request',
      },
    },
    audio: {
      title: 'Focus Lo-Fi',
      play: 'Play ambient lo-fi music',
      pause: 'Pause ambient lo-fi music',
      volume: 'Volume',
      playingFile: 'Now Playing',
      playingSynth: 'Ambient Lo-Fi Synth',
      paused: 'Paused (click to play)',
    },
    footer: {
      tagline:
        'Execution partner for B2B AI workflow automation and hands-on enterprise team enablement.',
      rights: `© 2026 ${BRAND_NAME.en}. All rights reserved.`,
    },
  },
};

export function formatNumber(value, lang, options = {}) {
  const locale = lang === 'fa' ? 'fa-IR' : 'en-US';
  return new Intl.NumberFormat(locale, options).format(value);
}
