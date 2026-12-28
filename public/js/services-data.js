/**
 * Detailed, executive-grade data for each dedicated service page (./service.html?id=...).
 * Written in clear, everyday language so any business owner immediately understands the value,
 * while giving each dedicated service page a rich, tailored hero banner and structured breakdown.
 */
export const SERVICE_ORDER = [
  'automation',
  'ai-management',
  'ai-academy',
  'content-studio',
  'videography',
  'ai-creation',
];

export const SERVICES_DETAIL = {
  fa: {
    ui: {
      allServicesLabel: 'انتخاب خدمت:',
      backHome: 'بازگشت به خانه',
      bookServiceCta: 'درخواست مشاوره رایگان این خدمت',
      askTelegramCta: 'سوال سریع در تلگرام',
      problemTitle: 'فرق کار به روش قدیم با روش هوشمند ما',
      beforeLabel: 'روش قدیمی و وقت‌گیر',
      afterLabel: 'بعد از همکاری با ما',
      deliverablesKicker: 'دقیقاً چه چیزهایی تحویل می‌گیرید؟',
      deliverablesTitle: 'کارهای عملی که براتون انجام می‌دیم',
      bestForKicker: 'این خدمت به درد چه کسانی می‌خوره؟',
      bestForTitle: 'مناسب این کسب‌وکارها',
      stepsKicker: 'چطور انجام می‌شه؟',
      stepsTitle: 'مراحل ساده و قدم‌به‌قدم',
      faqKicker: 'سوال‌های رایج همین بخش',
      faqTitle: 'چند سوال مهم که معمولاً می‌پرسن',
      bottomCtaTitle: 'آماده‌اید برای کسب‌وکارتون یک نقشه رایگان بکشیم؟',
      bottomCtaDesc: 'در یک گفت‌وگوی ۳۰ دقیقه‌ای رایگان، دقیقاً بهتون می‌گیم چه کاری سریع‌تر هزینه‌تون رو کم می‌کنه و فروش رو بالا می‌بره.',
      otherServicesTitle: 'بقیه خدمات ما رو هم ببینید',
      viewService: 'مشاهده جزئیات',
    },
    items: {
      automation: {
        id: 'automation',
        icon: 'flow',
        image: 'banner-cost-automation',
        alt: 'خودکار کردن کارهای شرکت و کارخانه و کاهش هزینه‌های روزانه',
        navLabel: 'کاهش هزینه و کارهای خودکار',
        badge: 'محبوب‌ترین خدمت · کاهش هزینه',
        shortTitle: 'کاهش هزینه و خودکار کردن کارها',
        shortDesc: 'کارهای تکراری ثبت سفارش، انبار، حسابداری و گزارش‌گیری رو بسپارید به سیستم هوشمند تا هزینه و خطا کم بشه.',
        bannerKicker: 'خدمات کاهش هزینه و خودکارسازی',
        bannerTitle: 'کارهای تکراری کسب‌وکارتون رو خودکار کنید تا هزینه‌ها پایین بیاد و وقتتون آزاد بشه',
        bannerSubtitle:
          'به‌جای اینکه کارمندها هر روز ساعت‌ها پای اکسل، ثبت دستی فاکتور و هماهنگی تلفنی بین انبار و فروش باشن، همه‌چیز رو طوری به هم وصل می‌کنیم که خود سیستم دقیق و بدون خطا انجام بده.',
        bannerStats: [
          { value: 'خودکار', label: 'ثبت سفارش و پیگیری بدون ورود دستی' },
          { value: 'سفارشی', label: 'منطبق بر ابزارهای فعلی سازمان' },
          { value: 'منظم', label: 'گزارش‌های خلاصه مدیریتی' },
        ],
        beforeAfter: {
          beforeText:
            'سفارش‌ها توی واتساپ و دفترچه گم می‌شن، انبار از فروش خبر نداره، و آخر هفته چند نفر باید تا دیر وقت عددها رو توی اکسل جمع کنن تا یه گزارش ساده آماده شه.',
          afterText:
            'هر سفارشی که میاد خودکار ثبت می‌شه، موجودی انبار لحظه‌ای کم می‌شه، فاکتور آماده می‌شه و هر روز صبح یک گزارش ساده و خوانا مستقیم روی گوشی مدیر میاد.',
        },
        deliverables: [
          {
            title: 'اتصال فروش، انبار و حسابداری به هم',
            desc: 'دیگه لازم نیست یک عدد رو سه بار توی سه تا فایل مختلف بنویسید؛ همه‌چیز خودکار به هم وصل می‌شه.',
          },
          {
            title: 'گزارش روزانه آماده روی گوشی شما',
            desc: 'هر شب یا هر صبح خلاصه فروش، موجودی و کارهای انجام‌شده به‌صورت ساده براتون ارسال می‌شه.',
          },
          {
            title: 'پیگیری خودکار مشتری‌ها و سفارش‌ها',
            desc: 'هیچ مشتری و هیچ سفارشی لای پیام‌های شلوغ فراموش نمی‌شه و پیام یادآوری خودکار می‌ره.',
          },
          {
            title: 'ساخت روی ابزارهای فعلی خودتون',
            desc: 'لازم نیست کل نرم‌افزارهای قبلی رو دور بریزید؛ ما سیستم هوشمند رو روی همین روال کار خودتون می‌چینیم.',
          },
        ],
        bestFor: [
          'کارخانه‌ها و کارگاه‌های تولیدی',
          'شرکت‌های پخش و عمده‌فروشی',
          'فروشگاه‌های شلوغ با سفارش بالا',
          'دفاتر خدماتی و کلینیک‌ها',
        ],
        steps: [
          {
            num: '۰۱',
            time: 'هفته اول',
            title: 'دیدن کارهای روزمره شما',
            desc: 'به زبان ساده بررسی می‌کنیم کدوم کارها بیشترین وقت و پول شما رو می‌گیرن.',
          },
          {
            num: '۰۲',
            time: 'هفته ۲ و ۳',
            title: 'ساخت و تست سیستم خودکار',
            desc: 'سیستم رو می‌سازیم و با چند سفارش واقعی تست می‌کنیم تا مطمئن شیم بی‌نقص کار می‌کنه.',
          },
          {
            num: '۰۳',
            time: 'هفته ۴ به بعد',
            title: 'آموزش ساده و پشتیبانی همیشگی',
            desc: 'به شما و همکارانتون خیلی ساده یاد می‌دیم چطور استفاده کنید و همیشه کنارتون هستیم.',
          },
        ],
        faq: [
          {
            q: 'آیا برای استفاده از این سیستم باید دانش کامپیوتری بالایی داشته باشیم؟',
            a: 'اصلاً! همه چیز طوری طراحی می‌شه که مثل کار با تلگرام یا یک فرم خیلی ساده باشه و کل تیم ظرف چند روز راحت باهاش کار می‌کنن.',
          },
          {
            q: 'اطلاعات فروش و مالی ما امن می‌مونه؟',
            a: 'بله، صد درصد. اطلاعات شما فقط روی سرور و حساب‌های اختصاصی خودتون نگهداری می‌شه و هیچ‌کس دیگه بهش دسترسی نداره.',
          },
        ],
      },

      'ai-management': {
        id: 'ai-management',
        icon: 'orbit',
        image: 'banner-ai-management',
        alt: 'مدیریت ۲۴ ساعته سایت، تلگرام و پیام مشتری‌ها با دستیار هوشمند',
        navLabel: 'مدیریت هوشمند سایت و ربات',
        badge: 'پاسخ‌گویی ۲۴ ساعته',
        shortTitle: 'مدیریت هوشمند سایت و پیام‌ها',
        shortDesc: 'سایت، تلگرام و دایرکت شما ۲۴ ساعته با لحن محترمانه جواب مشتری رو می‌ده و سفارش می‌گیره.',
        bannerKicker: 'مدیریت ۲۴ ساعته سایت و شبکه‌های شما',
        bannerTitle: 'دیگه هیچ مشتری به‌خاطر دیر جواب دادن از دست نمی‌ره — ۲۴ ساعته پاسخ‌گو باشید',
        bannerSubtitle:
          'یک دستیار هوشمند با لحن صمیمی خودتون روی سایت، تلگرام و اینستاگرام می‌ذاریم که در چند ثانیه جواب قیمت، موجودی و سوالات مشتری رو بده و شماره مشتری آماده خرید رو مستقیم بفرسته برای شما.',
        bannerStats: [
          { value: 'زیر ۱۰ ثانیه', label: 'سرعت جواب دادن به مشتری' },
          { value: '۲۴ ساعته', label: 'حتی نیمه‌شب و روزهای تعطیل' },
          { value: '۳ برابر', label: 'مشتری‌های ثبت‌شده بیشتر' },
        ],
        beforeAfter: {
          beforeText:
            'مشتری ساعت ۱۱ شب پیام می‌ده و قیمت می‌پرسه؛ تا فردا ظهر که شما جواب بدید، رفته از رقیب خرید کرده! سایت هم ماه‌هاست آپدیت نشده.',
          afterText:
            'دستیار هوشمند همون لحظه محترمانه جواب می‌ده، کاتالوگ و قیمت رو نشون می‌ده، شماره و درخواستش رو می‌گیره و فوری روی تلگرام شما خبر می‌ده.',
        },
        deliverables: [
          {
            title: 'ساخت ربات هوشمند اختصاصی تلگرام',
            desc: 'رباتی با نام و لوگوی کسب‌وکار شما که با زبان طبیعی فارسی مثل یک کارمند حرفه‌ای جواب مشتری رو می‌ده.',
          },
          {
            title: 'مدیریت و به‌روزرسانی منظم وب‌سایت',
            desc: 'قیمت‌ها، محصولات جدید، عکس‌ها و مقالات سایتتون همیشه مرتب و به‌روز نگه داشته می‌شن.',
          },
          {
            title: 'پاسخ‌گویی سریع به دایرکت و پیام‌ها',
            desc: 'سوالات تکراری مشتری‌ها خودکار جواب داده می‌شه و مشتری‌های جدی مستقیم به شما وصل می‌شن.',
          },
          {
            title: 'گزارش ساده هفتگی از مشتری‌ها',
            desc: 'هر هفته می‌بینید چند نفر پیام دادن، دنبال چه محصولی بودن و چند تا سفارش ثبت شده.',
          },
        ],
        bestFor: [
          'فروشگاه‌های آنلاین و پیج‌های اینستاگرام',
          'شرکت‌های خدماتی و مشاوره‌ای',
          'تولیدکنندگانی که فروش عمده و جزئی دارن',
          'کلینیک‌ها، آموزشگاه‌ها و رستوران‌ها',
        ],
        steps: [
          {
            num: '۰۱',
            time: 'روز ۱ تا ۳',
            title: 'یاد دادن اطلاعات کسب‌وکار به دستیار',
            desc: 'لیست محصولات، قیمت‌ها و سوالات رایج مشتری‌هاتون رو به زبان ساده به دستیار یاد می‌دیم.',
          },
          {
            num: '۰۲',
            time: 'روز ۴ تا ۱۰',
            title: 'وصل کردن به سایت و تلگرام شما',
            desc: 'دستیار رو روی تلگرام و سایت فعال می‌کنیم و چند روز همراه شما تستش می‌کنیم.',
          },
          {
            num: '۰۳',
            time: 'پشتیبانی ماهانه',
            title: 'آپدیت همیشگی و بهتر شدن پاسخ‌ها',
            desc: 'هر وقت محصول یا قیمت جدیدی اضافه شد، سریع به‌روزرسانی می‌کنیم.',
          },
        ],
        faq: [
          {
            q: 'مشتری متوجه می‌شه داره با ربات حرف می‌زنه یا حس بدی می‌گیره؟',
            a: 'دستیار با لحن بسیار طبیعی، مودبانه و دقیقاً با ادبیات خود شما صحبت می‌کنه و هر جا سوال پیچیده‌ای بود، فوری پیام رو می‌فرسته برای خودتون.',
          },
          {
            q: 'می‌تونم خودم هم هر وقت خواستم جواب مشتری رو بدم؟',
            a: 'بله! کنترل کامل دست شماست و هر لحظه می‌تونید وارد گفت‌وگو بشید یا شماره مشتری رو بردارید و تماس بگیرید.',
          },
        ],
      },

      'ai-academy': {
        id: 'ai-academy',
        icon: 'academy',
        image: 'banner-ai-academy',
        alt: 'آموزش ساده و کاربردی هوش مصنوعی به پرسنل و کارمندان شرکت',
        navLabel: 'آموزش ساده تیم و پرسنل',
        badge: 'آموزش عملی و ساده',
        shortTitle: 'آموزش هوش مصنوعی به کارمندان',
        shortDesc: 'به زبان خیلی ساده به تیم شما یاد می‌دیم چطور با ابزارهای هوشمند کارشون رو دو برابر سریع‌تر انجام بدن.',
        bannerKicker: 'آکادمی اختصاصی و ساده برای تیم شما',
        bannerTitle: 'به کارمندانتون با زبان ساده یاد می‌دیم چطور از هوش مصنوعی در کار روزانه استفاده کنن',
        bannerSubtitle:
          'بدون اصطلاحات سخت انگلیسی و کلاس‌های خسته‌کننده! در جلسات کوتاه ۲۵ دقیقه‌ای، دقیقاً روی فایل‌ها، نامه‌ها و کارهای واقعی شرکت خودتون تمرین می‌کنیم تا کل تیم سریع‌تر و کم‌خطاتر کار کنن.',
        bannerStats: [
          { value: '۲۵ دقیقه', label: 'زمان هر تمرین کوتاه و کاربردی' },
          { value: '۱۰۰٪ عملی', label: 'روی کارهای واقعی خود شما' },
          { value: 'ساده و فارسی', label: 'مناسب حتی افراد غیرفنی' },
        ],
        beforeAfter: {
          beforeText:
            'همه اسم هوش مصنوعی رو شنیدن ولی نمی‌دونن توی کار روزمره‌شون چطور ازش استفاده کنن؛ کلی وقت صرف نوشتن نامه، گزارش، اکسل و پاسخ به مشتری می‌شه.',
          afterText:
            'هر واحد (فروش، اداری، تولید و محتوا) دقیقاً بلده چه ابزارهایی سرعت کارش رو دو برابر می‌کنه و بدون ترس از تکنولوژی ازشون استفاده می‌کنه.',
        },
        deliverables: [
          {
            title: 'برنامه آموزشی اختصاصی هر بخش',
            desc: 'تیم فروش، تیم اداری، حسابداری و مدیریت هر کدوم آموزش مخصوص کار خودشون رو می‌بینن.',
          },
          {
            title: 'ویدیوها و راهنماهای کوتاه فارسی',
            desc: 'هر همکار هر وقت خواست می‌تونه توی ۵ دقیقه ویدیوی راهنمای کارش رو دوباره ببینه.',
          },
          {
            title: 'بسته آماده دستورات کاربردی (بدون نیاز به حفظ کردن)',
            desc: 'الگوهای آماده نامه، گزارش، پاسخ مشتری و تحلیل فروش رو آماده تحویلشون می‌دیم.',
          },
          {
            title: 'پشتیبانی و رفع اشکال واقعی',
            desc: 'تا وقتی کل تیم راحت راه بیفتن، کنارشون هستیم و به تک‌تک سوالاتشون جواب می‌دیم.',
          },
        ],
        bestFor: [
          'شرکت‌ها و کارخانه‌هایی با ۱۰ تا ۲۰۰ نفر پرسنل',
          'تیم‌های فروش و پشتیبانی مشتری',
          'مدیرانی که می‌خوان تیمشون به‌روز و سریع باشه',
          'پرسنلی که تجربه قبلی با هوش مصنوعی ندارن',
        ],
        steps: [
          {
            num: '۰۱',
            time: 'هفته اول',
            title: 'آشنایی با سطح تیم شما',
            desc: 'می‌بینیم هر بخش چه کارهایی انجام می‌ده تا آموزش دقیقاً به درد همون کار بخوره.',
          },
          {
            num: '۰۲',
            time: 'هفته ۲ و ۳',
            title: 'برگزاری کارگاه‌های کوتاه و عملی',
            desc: 'حضوری یا آنلاین، بدون اینکه کار روزانه شرکت بخوابه، قدم‌به‌قدم تمرین می‌کنیم.',
          },
          {
            num: '۰۳',
            time: 'هفته ۴ به بعد',
            title: 'تحویل راهنمای اختصاصی و پشتیبانی',
            desc: 'کل راهنماها برای شرکتتون می‌مونه و حتی برای کارمندهای جدید هم قابل استفاده‌ست.',
          },
        ],
        faq: [
          {
            q: 'اگه کارمندهای ما سنشون بالاست یا با کامپیوتر خیلی راحت نیستن چی؟',
            a: 'تخصص ما دقیقاً همینه! آموزش‌ها کاملاً به زبان ساده، فارسی، بدون اصطلاحات پیچیده و با صبر و حوصله انجام می‌شه.',
          },
          {
            q: 'آموزش‌ها آنلاین برگزار می‌شه یا حضوری؟',
            a: 'هر دو امکان‌پذیره؛ هم می‌تونیم حضوری در محل شرکت شما باشیم و هم آنلاین با ویدیوهای ضبط‌شده.',
          },
        ],
      },

      'content-studio': {
        id: 'content-studio',
        icon: 'media',
        image: 'banner-content-studio',
        alt: 'استودیو تولید محتوای اینستاگرام، یوتیوب و وب‌سایت',
        navLabel: 'تولید محتوای اینستاگرام و یوتیوب',
        badge: 'دیده شدن و جذب مشتری',
        shortTitle: 'تولید محتوای اینستاگرام و یوتیوب',
        shortDesc: 'از ایده و متن تا تدوین ویدیو و پست منظم؛ پیج و سایتتون همیشه زنده و مشتری‌ساز می‌مونه.',
        bannerKicker: 'استودیو تولید محتوای حرفه‌ای',
        bannerTitle: 'صفحه اینستاگرام، یوتیوب و سایتتون رو همیشه زنده، شیک و پرفروش نگه می‌داریم',
        bannerSubtitle:
          'لازم نیست خودتون درگیر ایده پیدا کردن، تدوین ویدیو و پست گذاشتن بشید. تیم ما از نوشتن متن و سناریو تا تدوین، کاور و انتشار منظم رو انجام می‌ده تا مشتری‌ها هر روز شما رو ببینن و بهتون اعتماد کنن.',
        bannerStats: [
          { value: '۳ برابر', label: 'دیده شدن بیشتر در شبکه‌ها' },
          { value: 'منظم و کامل', label: 'برنامه ماهانه بدون وقفه' },
          { value: 'صفر تا صد', label: 'ایده، متن، تدوین و انتشار' },
        ],
        beforeAfter: {
          beforeText:
            'یک ماه با ذوق پست می‌ذارید، ماه بعد سرتون شلوغ می‌شه و پیج و سایت رها می‌شه؛ مخاطب فکر می‌کنه کسب‌وکار دیگه فعال نیست.',
          afterText:
            'هر هفته طبق برنامه منظم ویدیوهای جذاب، پست‌های آموزشی و مطالب مفید منتشر می‌شه و پیجتون به یک ویترین همیشگی برای جذب مشتری تبدیل می‌شه.',
        },
        deliverables: [
          {
            title: 'برنامه محتوایی ساده و شفاف ماهانه',
            desc: 'اول هر ماه دقیقاً می‌دونید چه ویدیوها و پست‌هایی قراره منتشر بشه و قبل از انتشار تاییدش می‌کنید.',
          },
          {
            title: 'نوشتن سناریوهای جذاب و خودمونی',
            desc: 'متن‌هایی که مشتری واقعاً تا آخرش رو می‌بینه و حس خوبی نسبت به برند شما پیدا می‌کنه.',
          },
          {
            title: 'تدوین حرفه‌ای ریلز و ویدیوهای یوتیوب',
            desc: 'ریتم سریع، زیرنویس خوانا، صداگذاری تمیز و کاورهای چشم‌گیر برای جذب کلیک بیشتر.',
          },
          {
            title: 'مطالب خواندنی برای وب‌سایت شما',
            desc: 'طوری می‌نویسیم که وقتی مشتری توی گوگل دنبال محصول یا خدمتتون می‌گرده، سایت شما رو پیدا کنه.',
          },
        ],
        bestFor: [
          'برندها و تولیدکنندگان محصولات مصرفی',
          'فروشگاه‌ها و کسب‌وکارهای محلی و کشوری',
          'مدیران و متخصصانی که می‌خوان دیده بشن',
          'شرکت‌هایی که وقت مدیریت پیج ندارن',
        ],
        steps: [
          {
            num: '۰۱',
            time: 'هفته اول',
            title: 'شناخت مشتری‌ها و طراحی برنامه ماهانه',
            desc: 'می‌بینیم مشتری شما دنبال چیه و تقویم یک ماه کامل رو آماده می‌کنیم.',
          },
          {
            num: '۰۲',
            time: 'هفته ۲ و ۳',
            title: 'تولید، تدوین و طراحی کاورها',
            desc: 'ویدیوها و پست‌ها تدوین می‌شن و قبل از انتشار برای تایید شما فرستاده می‌شن.',
          },
          {
            num: '۰۳',
            time: 'پایان هر ماه',
            title: 'انتشار منظم و گزارش ساده نتیجه',
            desc: 'می‌بینید کدوم پست‌ها بیشترین بازدید و پیام مشتری رو آوردن تا ماه بعد قوی‌تر بشیم.',
          },
        ],
        faq: [
          {
            q: 'حتماً باید خودم جلوی دوربین بیام؟',
            a: 'نه لزوماً! اگر دوست دارید می‌تونیم از محصول، محیط کار، گوینده یا ویدیوهای ترکیبی استفاده کنیم و اصلاً اجباری به حضور جلوی دوربین نیست.',
          },
          {
            q: 'قبل از گذاشتن هر پست، ما می‌تونیم ببینیمش؟',
            a: 'بله، حتماً. هیچ پستی بدون تایید نهایی شما منتشر نمی‌شه.',
          },
        ],
      },

      videography: {
        id: 'videography',
        icon: 'camera',
        image: 'banner-videography',
        alt: 'فیلم‌برداری و عکاسی حرفه‌ای از محصول، فروشگاه و خط تولید کارخانه',
        navLabel: 'فیلم‌برداری و عکاسی حرفه‌ای',
        badge: 'کیفیت سینمایی و واقعی',
        shortTitle: 'فیلم‌برداری و عکاسی حرفه‌ای',
        shortDesc: 'عکس و تیزر تمیز و شیک از محصولات، فروشگاه یا خط تولیدتون که اعتبار کارتون رو چند برابر می‌کنه.',
        bannerKicker: 'تیم تخصصی عکاسی و فیلم‌برداری تجاری',
        bannerTitle: 'کیفیت واقعی محصول و کارتون رو با عکس و فیلم حرفه‌ای به چشم مشتری بیارید',
        bannerSubtitle:
          'خیلی وقت‌ها محصول شما عالیه اما چون عکسش با موبایل و نور بد گرفته شده، مشتری بهش اعتماد نمی‌کنه. ما با دوربین، نورپردازی حرفه‌ای و کارگردانی دقیق، ظاهر کارتون رو در سطح برندهای تراز اول نشون می‌دیم.',
        bannerStats: [
          { value: '4K سینمایی', label: 'کیفیت فیلم‌برداری و رنگ' },
          { value: 'استودیو یا محل', label: 'فیلم‌برداری در کارخانه یا استودیو' },
          { value: 'آماده انتشار', label: 'خروجی مناسب سایت، پیج و کاتالوگ' },
        ],
        beforeAfter: {
          beforeText:
            'عکس‌های تار و کم‌نور با موبایل باعث می‌شه مشتری نتونه کیفیت واقعی محصول یا بزرگی کارخانه شما رو ببینه و سراغ رقیب بره.',
          afterText:
            'عکس‌های شفاف و لوکس از محصولات و تیزرهای حرفه‌ای از خط تولید، همون نگاه اول اعتماد خریدار عمده و جزئی رو جلب می‌کنه.',
        },
        deliverables: [
          {
            title: 'تیزر تبلیغاتی و معرفی کسب‌وکار',
            desc: 'ویدیوهای ۱ تا ۳ دقیقه‌ای خوش‌ساخت برای معرفی کارخانه، شرکت یا فروشگاه به مشتری‌ها و نمایندگان.',
          },
          {
            title: 'عکاسی تمیز و شیک از محصولات',
            desc: 'عکس‌های باکیفیت روی پس‌زمینه تمیز یا چیدمان واقعی برای سایت، کاتالوگ و اینستاگرام.',
          },
          {
            title: 'فیلم‌برداری از خط تولید و پشت‌صحنه',
            desc: 'نشان دادن نظم، دستگاه‌ها و تیم واقعی شما که بهترین راه برای ساختن اعتماد در مشتریه.',
          },
          {
            title: 'تدوین، نور و رنگ و تحویل در همه ابعاد',
            desc: 'فایل‌ها هم عمودی برای اینستاگرام و هم افقی برای سایت و یوتیوب آماده تحویل می‌شن.',
          },
        ],
        bestFor: [
          'کارخانه‌ها و تولیدکنندگان (شوینده، غذایی، بهداشتی، صنعتی)',
          'فروشگاه‌های آنلاین که عکس محصول تمیز می‌خوان',
          'کلینیک‌ها، رستوران‌ها و مجموعه‌های خدماتی',
          'برندهایی که کاتالوگ و غرفه نمایشگاهی دارن',
        ],
        steps: [
          {
            num: '۰۱',
            time: 'پیش از ضبط',
            title: 'برنامه‌ریزی صحنه‌ها و نور',
            desc: 'دقیقاً مشخص می‌کنیم از چه محصولاتی و از چه زاویه‌هایی عکس و فیلم بگیریم تا روز ضبط سریع و منظم باشه.',
          },
          {
            num: '۰۲',
            time: 'روز تصویربرداری',
            title: 'ضبط حرفه‌ای در محل یا استودیو',
            desc: 'تیم ما با دوربین و نور کامل میاد یا محصولات رو در استودیو عکاسی می‌کنیم.',
          },
          {
            num: '۰۳',
            time: '۵ تا ۷ روز بعد',
            title: 'اصلاح رنگ، تدوین و تحویل کامل',
            desc: 'تمام عکس‌ها و ویدیوها مرتب، ادیت‌شده و آماده استفاده در سایت و شبکه‌ها تحویل می‌شن.',
          },
        ],
        faq: [
          {
            q: 'برای عکاسی محصول حتماً باید بیایم استودیو یا شما میاید محل ما؟',
            a: 'هر دو راه ممکنه! برای محصولات سبک می‌تونید ارسال کنید استودیو، و برای خط تولید، فروشگاه یا کارخانه تیم ما با تجهیزات کامل میاد محل شما.',
          },
          {
            q: 'خروجی‌ها برای اینستاگرام و سایت جداگانه تحویل داده می‌شه؟',
            a: 'بله، هم نسخه عمودی برای ریلز و استوری و هم نسخه افقی باکیفیت برای سایت و یوتیوب رو تحویل می‌گیرید.',
          },
        ],
      },

      'ai-creation': {
        id: 'ai-creation',
        icon: 'spark',
        image: 'banner-ai-creation',
        alt: 'ساخت بنر تبلیغاتی، کاتالوگ و طرح‌های خلاقانه با هوش مصنوعی',
        navLabel: 'ساخت تبلیغات با هوش مصنوعی',
        badge: 'سریع و کم‌هزینه',
        shortTitle: 'ساخت تبلیغات و بنر با هوش مصنوعی',
        shortDesc: 'بنرهای تبلیغاتی، عکس‌های خلاقانه و کاتالوگ‌های مدرن با سرعت بالا و هزینه خیلی کمتر از روش سنتی.',
        bannerKicker: 'استودیو خلاقیت و گرافیک با هوش مصنوعی',
        bannerTitle: 'بنرهای تبلیغاتی، کاتالوگ و ویدیوهای خاص با سرعت چندبرابری و هزینه بسیار کمتر',
        bannerSubtitle:
          'به‌جای هفته‌ها معطلی و هزینه‌های سنگین دکور و لوکیشن، ما هنر طراحان واقعی رو با جدیدترین ابزارهای هوش مصنوعی ترکیب می‌کنیم تا برای هر جشنواره و فروش ویژه، طرح‌های خیره‌کننده و یکدست داشته باشید.',
        bannerStats: [
          { value: '۵ برابر', label: 'سرعت بیشتر در تحویل طرح‌ها' },
          { value: 'تا ۷۰٪', label: 'صرفه‌جویی در هزینه تبلیغات' },
          { value: 'اختصاصی برند', label: 'با رنگ و هویت خود شما' },
        ],
        beforeAfter: {
          beforeText:
            'برای هر مناسبت یا تخفیف فصلی، یا باید هزینه سنگین عکاسی و دکور جدید بدید یا از طرح‌های تکراری و بی‌روح استفاده کنید.',
          afterText:
            'ظرف چند روز یک بسته کامل از بنرهای شیک، عکس‌های تبلیغاتی خلاقانه و ویدیوهای کوتاه هماهنگ با رنگ برند خودتون آماده انتشار دارید.',
        },
        deliverables: [
          {
            title: 'طراحی بنرهای تبلیغاتی برای سایت و شبکه‌ها',
            desc: 'بنرهای مدرن و چشم‌نواز که دقیقاً پیام محصول شما رو در یک نگاه به مشتری منتقل می‌کنن.',
          },
          {
            title: 'قرار دادن محصول شما در فضاهای لوکس و خاص',
            desc: 'از یک عکس ساده محصول شما، ده‌ها صحنه تبلیغاتی جذاب (آشپزخانه مدرن، طبیعت، استودیو) می‌سازیم.',
          },
          {
            title: 'ساخت کاتالوگ و بروشورهای مدرن',
            desc: 'طراحی تمیز و قابل ارسال در تلگرام و واتساپ برای معرفی سریع به خریداران عمده و جزئی.',
          },
          {
            title: 'ویدیوها و انیمیشن‌های کوتاه تبلیغاتی',
            desc: 'کلیپ‌های جذاب برای معرفی ویژگی‌های محصول و تبلیغات پربازده.',
          },
        ],
        bestFor: [
          'فروشگاه‌های اینترنتی با تنوع محصول بالا',
          'کسب‌وکارهایی که کمپین‌های فصلی و تخفیفی دارن',
          'برندهایی که ظاهر مدرن و متفاوت می‌خوان',
          'شرکت‌هایی که می‌خوان با بودجه منطقی تبلیغ کنن',
        ],
        steps: [
          {
            num: '۰۱',
            time: 'روز ۱',
            title: 'دریافت عکس محصول و رنگ برند شما',
            desc: 'عکس‌های فعلی محصول و هدف تبلیغ رو می‌گیریم تا سبک بصری رو مشخص کنیم.',
          },
          {
            num: '۰۲',
            time: 'روز ۲ تا ۴',
            title: 'طراحی و کارگردانی هنری با هوش مصنوعی',
            desc: 'طراحان ما ایده‌ها رو با هوش مصنوعی می‌سازن و جزئیات، نوشته‌ها و رنگ‌ها رو دستی تمیزکاری می‌کنن.',
          },
          {
            num: '۰۳',
            time: 'روز ۵',
            title: 'بازبینی شما و تحویل فایل‌های نهایی',
            desc: 'هر اصلاحی بخواید اعمال می‌کنیم و فایل‌های آماده چاپ و انتشار رو تحویل می‌دیم.',
          },
        ],
        faq: [
          {
            q: 'طرح‌های هوش مصنوعی غیرطبیعی یا به‌هم‌ریخته نمی‌شن؟',
            a: 'نه! ما فقط دکمه تولید نمی‌زنیم؛ هر طرح توسط طراح گرافیک ما کارگردانی، اصلاح رنگ و تایپوگرافی فارسی تمیز می‌شه تا کاملاً واقعی و حرفه‌ای باشه.',
          },
          {
            q: 'روی بنرها می‌شه متن فارسی شیک و خوانا گذاشت؟',
            a: 'بله، تمام نوشته‌های فارسی با فونت‌های استاندارد و تمیز توسط تیم طراحی روی خروجی نهایی چیده می‌شن.',
          },
        ],
      },
    },
  },

  en: {
    ui: {
      allServicesLabel: 'Choose a service:',
      backHome: 'Back to Home',
      bookServiceCta: 'Book a free chat for this service',
      askTelegramCta: 'Quick Telegram chat',
      problemTitle: 'Old messy routine vs. our simple smart setup',
      beforeLabel: 'Before working with us',
      afterLabel: 'After our setup',
      deliverablesKicker: 'What you actually get',
      deliverablesTitle: 'Clear, practical deliverables',
      bestForKicker: 'Who this helps most',
      bestForTitle: 'Great fit for these businesses',
      stepsKicker: 'How it works',
      stepsTitle: '3 clear steps from start to finish',
      faqKicker: 'Service Q&A',
      faqTitle: 'Common questions about this service',
      bottomCtaTitle: 'Want a simple, free plan tailored to your business?',
      bottomCtaDesc: 'In a friendly 30-minute call we show you the fastest way to cut busywork and grow.',
      otherServicesTitle: 'Explore our other services',
      viewService: 'View details',
    },
    items: {
      automation: {
        id: 'automation',
        icon: 'flow',
        image: 'banner-cost-automation',
        alt: 'Business process automation and cost reduction dashboard',
        navLabel: 'Cost Cutting & Automation',
        badge: 'Most Popular · Cost Savings',
        shortTitle: 'Cut Costs & Automate Routine Work',
        shortDesc: 'Connect orders, inventory, billing, and daily reports so your team stops wasting hours on manual copy-paste.',
        bannerKicker: 'Cost Reduction & Smart Automation',
        bannerTitle: 'Automate repetitive daily tasks so costs drop and your team gets hours back',
        bannerSubtitle:
          'Instead of staff spending hours every week copying numbers between spreadsheets, messages, and invoices, we connect your tools so routine work runs accurately on its own.',
        bannerStats: [
          { value: 'Automated', label: 'Order capture and tracking without manual re-entry' },
          { value: 'Tailored', label: 'Built around your existing tools and channels' },
          { value: 'Structured', label: 'Scheduled daily summaries for leadership' },
        ],
        beforeAfter: {
          beforeText:
            'Orders get buried in chats, stock numbers drift out of sync, and managers wait until the end of the week for hand-built spreadsheets.',
          afterText:
            'Every order updates stock and billing automatically, follow-ups go out on time, and a simple morning summary lands right on your phone.',
        },
        deliverables: [
          {
            title: 'Connected Sales, Stock & Finance',
            desc: 'Enter an order once and let inventory, invoicing, and tracking stay in sync automatically.',
          },
          {
            title: 'Simple Daily Owner Reports',
            desc: 'Get a clean, easy-to-read summary of sales, stock, and pending work every morning.',
          },
          {
            title: 'Automatic Customer Follow-Ups',
            desc: 'No inquiry or order slips through the cracks during busy hours.',
          },
          {
            title: 'Built Around Your Current Tools',
            desc: 'No need to throw away everything you already use—we plug into your existing workflow.',
          },
        ],
        bestFor: [
          'Factories & manufacturing workshops',
          'Wholesale & distribution businesses',
          'Busy retail & online stores',
          'Clinics & service companies',
        ],
        steps: [
          {
            num: '01',
            time: 'Week 1',
            title: 'Spot the biggest time drains',
            desc: 'We review your daily routine in plain terms and pick the quickest wins first.',
          },
          {
            num: '02',
            time: 'Weeks 2–3',
            title: 'Build & test with real orders',
            desc: 'We set up the automation and verify it on real cases until it runs smoothly.',
          },
          {
            num: '03',
            time: 'Week 4+',
            title: 'Simple training & ongoing care',
            desc: 'We walk your team through it step by step and stay by your side.',
          },
        ],
        faq: [
          {
            q: 'Does my team need technical skills to use it?',
            a: 'Not at all. Everything is designed to feel as simple as sending a message or checking a clean dashboard.',
          },
          {
            q: 'Does our company data stay private?',
            a: 'Yes, 100%. Everything runs on your own accounts and stays strictly under your control.',
          },
        ],
      },
      'ai-management': {
        id: 'ai-management',
        icon: 'orbit',
        image: 'banner-ai-management',
        alt: '24/7 AI assistant managing website and customer messages',
        navLabel: '24/7 Website & Bot Care',
        badge: 'Always-On Replies',
        shortTitle: '24/7 Website & Customer Assistant',
        shortDesc: 'Keep your site fresh and reply to Telegram, website, and DM inquiries in seconds—day or night.',
        bannerKicker: '24/7 Digital Front Desk',
        bannerTitle: 'Never lose a customer to slow replies—stay responsive 24/7',
        bannerSubtitle:
          'We set up a warm, well-trained AI assistant for your Telegram, website, and DMs that answers pricing and product questions in seconds and sends ready buyers straight to you.',
        bannerStats: [
          { value: '< 10 sec', label: 'Average first reply time' },
          { value: '24 / 7', label: 'Works nights & weekends' },
          { value: '3× More', label: 'Captured buyer inquiries' },
        ],
        beforeAfter: {
          beforeText:
            'A buyer asks for a price at 10 PM; by the time someone replies next afternoon, they already bought elsewhere.',
          afterText:
            'Your AI assistant replies politely in seconds, shares product info, collects their phone number, and alerts you immediately.',
        },
        deliverables: [
          {
            title: 'Custom Branded Telegram Bot',
            desc: 'Answers questions naturally in your tone, showcases services, and forwards leads to your team.',
          },
          {
            title: 'Regular Website Updates',
            desc: 'Products, prices, banners, and pages stay clean and current without you lifting a finger.',
          },
          {
            title: 'Fast DM & Inquiry Handling',
            desc: 'Routine questions get instant answers while serious buyers are routed right to you.',
          },
          {
            title: 'Simple Weekly Summary',
            desc: 'See how many people reached out, what they asked for, and how many leads came in.',
          },
        ],
        bestFor: [
          'Online stores & social shops',
          'Service & consulting businesses',
          'Manufacturers handling wholesale inquiries',
          'Clinics, academies & booking businesses',
        ],
        steps: [
          {
            num: '01',
            time: 'Days 1–3',
            title: 'Teach the assistant your business',
            desc: 'We load your products, pricing rules, and common customer questions.',
          },
          {
            num: '02',
            time: 'Days 4–10',
            title: 'Launch on Telegram & your site',
            desc: 'We connect everything and test real customer conversations together.',
          },
          {
            num: '03',
            time: 'Ongoing',
            title: 'Continuous updates & tuning',
            desc: 'Whenever prices or offers change, we update your channels right away.',
          },
        ],
        faq: [
          {
            q: 'Can I step in and reply to a customer myself anytime?',
            a: 'Yes! You always stay in control and receive every lead directly on your phone.',
          },
        ],
      },
      'ai-academy': {
        id: 'ai-academy',
        icon: 'academy',
        image: 'banner-ai-academy',
        alt: 'Practical hands-on AI training academy for business staff',
        navLabel: 'Practical Team AI Training',
        badge: 'Easy & Hands-On',
        shortTitle: 'Simple AI Training for Your Staff',
        shortDesc: 'Short, jargon-free 25-minute lessons on your team’s real daily tasks so everyone works faster.',
        bannerKicker: 'Practical In-House AI Academy',
        bannerTitle: 'Help your everyday staff use AI comfortably—without confusing tech jargon',
        bannerSubtitle:
          'Skip dry lectures. In short 25-minute practical sessions built around your team’s actual emails, tables, and customer messages, everyone learns habits they use the very same day.',
        bannerStats: [
          { value: '25 min', label: 'Short, stress-free sessions' },
          { value: '100% Real', label: 'Practiced on your own files' },
          { value: 'Zero Jargon', label: 'Built for non-technical staff' },
        ],
        beforeAfter: {
          beforeText:
            'Staff hear about AI everywhere but feel intimidated and keep doing slow manual drafting and reporting.',
          afterText:
            'Sales, admin, and operations staff confidently use ready-made templates and save hours every week.',
        },
        deliverables: [
          {
            title: 'Role-Specific Simple Lessons',
            desc: 'Separate practical tracks for sales, admin, finance, and management.',
          },
          {
            title: 'Short Video Guides to Replay Anytime',
            desc: '5-minute reference clips staff can rewatch whenever they need a reminder.',
          },
          {
            title: 'Ready-to-Use Prompt & Template Pack',
            desc: 'Tested templates for proposals, reports, emails, and customer replies.',
          },
          {
            title: 'Friendly Q&A Support',
            desc: 'We stay available to answer questions until every team member feels confident.',
          },
        ],
        bestFor: [
          'Companies & factories with 10–200 staff',
          'Sales and customer support teams',
          'Owners wanting a modern, faster team',
          'Non-technical staff starting from scratch',
        ],
        steps: [
          {
            num: '01',
            time: 'Week 1',
            title: 'Match your team’s real tasks',
            desc: 'We look at what each department does daily so every minute of training pays off.',
          },
          {
            num: '02',
            time: 'Weeks 2–3',
            title: 'Short hands-on workshops',
            desc: 'Live online or on-site sessions without slowing down daily work.',
          },
          {
            num: '03',
            time: 'Week 4+',
            title: 'Playbooks & ongoing help',
            desc: 'Your company keeps all guides for current and future hires.',
          },
        ],
        faq: [
          {
            q: 'What if our staff are not very comfortable with computers?',
            a: 'That is exactly who we teach best—calm pace, plain examples, zero confusing terms.',
          },
        ],
      },
      'content-studio': {
        id: 'content-studio',
        icon: 'media',
        image: 'banner-content-studio',
        alt: 'Multi-platform content studio for Instagram, YouTube, and website',
        navLabel: 'Instagram, YouTube & Site Content',
        badge: 'Steady Growth',
        shortTitle: 'Instagram, YouTube & Web Content',
        shortDesc: 'Consistent ideas, scripts, editing, and articles so your brand stays active and wins trust.',
        bannerKicker: 'Full-Service Content Studio',
        bannerTitle: 'Keep your Instagram, YouTube, and website consistently active and sales-ready',
        bannerSubtitle:
          'Stop stressing over what to post next. We plan your monthly calendar, write friendly scripts, edit crisp videos, and publish helpful website articles that bring customers to you.',
        bannerStats: [
          { value: '3× Reach', label: 'Stronger visibility across channels' },
          { value: 'Monthly Plan', label: 'Consistent publishing, zero gaps' },
          { value: 'End-to-End', label: 'Ideas, scripts, editing & covers' },
        ],
        beforeAfter: {
          beforeText:
            'You post enthusiastically for a few weeks, then work gets busy and your pages go quiet for months.',
          afterText:
            'Fresh, polished reels, videos, and articles publish every week like clockwork—building trust around the clock.',
        },
        deliverables: [
          {
            title: 'Clear Monthly Content Calendar',
            desc: 'Know every topic in advance and approve everything before it goes live.',
          },
          {
            title: 'Relatable, Human Scripts',
            desc: 'Clear storytelling that keeps viewers watching and motivates them to message you.',
          },
          {
            title: 'Clean Editing & Thumbnails',
            desc: 'Crisp pacing, readable captions, clean sound, and eye-catching covers.',
          },
          {
            title: 'Google-Friendly Website Articles',
            desc: 'Helpful pages written so buyers searching online find your business first.',
          },
        ],
        bestFor: [
          'Consumer & manufacturing brands',
          'Online and local retail shops',
          'Founders wanting stronger authority',
          'Busy teams without an in-house media crew',
        ],
        steps: [
          {
            num: '01',
            time: 'Week 1',
            title: 'Plan your monthly calendar',
            desc: 'We map topics directly to what your customers ask and care about.',
          },
          {
            num: '02',
            time: 'Weeks 2–3',
            title: 'Produce, edit & review',
            desc: 'Everything is edited cleanly and sent to you for quick approval.',
          },
          {
            num: '03',
            time: 'Every Month',
            title: 'Publish & share simple results',
            desc: 'See which posts drove views and inquiries so each month performs even better.',
          },
        ],
        faq: [
          {
            q: 'Do I have to appear on camera myself?',
            a: 'Not at all—we can showcase products, workspace footage, voiceovers, or motion graphics.',
          },
        ],
      },
      videography: {
        id: 'videography',
        icon: 'camera',
        image: 'banner-videography',
        alt: 'Commercial photography and factory videography',
        navLabel: 'Pro Photo & Video',
        badge: 'Cinema Quality',
        shortTitle: 'Pro Product Photo & Video',
        shortDesc: 'Crisp studio photography and factory/company films that make your quality obvious at first glance.',
        bannerKicker: 'Commercial Photography & Film Crew',
        bannerTitle: 'Show the real quality of your products and workplace with pro photo & video',
        bannerSubtitle:
          'Great products lose sales when shown in dim phone snapshots. With cinema lighting, sharp lenses, and clean art direction, we make your brand look as trustworthy as it really is.',
        bannerStats: [
          { value: '4K Cinema', label: 'Sharp video & true-to-life color' },
          { value: 'On-Site / Studio', label: 'Factory floor or clean studio' },
          { value: 'All Formats', label: 'Ready for web, reels & catalogs' },
        ],
        beforeAfter: {
          beforeText:
            'Blurry phone photos hide your real craftsmanship and make buyers hesitate before ordering.',
          afterText:
            'Clean studio shots and smooth facility films immediately build confidence with retail and wholesale buyers.',
        },
        deliverables: [
          {
            title: 'Brand & Factory Showcase Films',
            desc: '1–3 minute films introducing your team, machines, and quality standards.',
          },
          {
            title: 'Clean Studio & Lifestyle Product Photos',
            desc: 'Crisp imagery ready for e-commerce, catalogs, and billboards.',
          },
          {
            title: 'Behind-the-Scenes Production Reels',
            desc: 'Authentic clips that show buyers how carefully you make your products.',
          },
          {
            title: 'Color Grading & Multi-Size Export',
            desc: 'Delivered in both vertical (Reels/Stories) and horizontal (Web/YouTube) formats.',
          },
        ],
        bestFor: [
          'Factories & industrial producers',
          'E-commerce & retail product brands',
          'Clinics, hospitality & showrooms',
          'Brands preparing catalogs or trade booths',
        ],
        steps: [
          {
            num: '01',
            time: 'Pre-Shoot',
            title: 'Shot list & lighting plan',
            desc: 'We plan every scene in advance so shoot day is smooth and fast.',
          },
          {
            num: '02',
            time: 'Shoot Day',
            title: 'On-site or studio capture',
            desc: 'Our crew brings cameras, lights, and stabilizers to capture clean footage.',
          },
          {
            num: '03',
            time: '5–7 Days',
            title: 'Editing, color & delivery',
            desc: 'Receive polished photos and videos ready to publish everywhere.',
          },
        ],
        faq: [
          {
            q: 'Can you shoot directly at our factory or shop?',
            a: 'Yes! We bring full portable lighting and camera gear to your location, or shoot products in our studio.',
          },
        ],
      },
      'ai-creation': {
        id: 'ai-creation',
        icon: 'spark',
        image: 'banner-ai-creation',
        alt: 'AI-powered advertising banners, catalogs, and creative visuals',
        navLabel: 'AI Ads & Visuals',
        badge: 'Fast & Affordable',
        shortTitle: 'AI Banners, Catalogs & Ads',
        shortDesc: 'Eye-catching ad banners, product scenes, and modern catalogs delivered faster at a fraction of traditional cost.',
        bannerKicker: 'AI Creative & Ad Design Studio',
        bannerTitle: 'Launch fresh ad banners, product scenes, and catalogs 5× faster for far less cost',
        bannerSubtitle:
          'We combine real human art direction with modern AI visual tools so every seasonal sale, launch, or catalog gets polished, on-brand visuals in days instead of weeks.',
        bannerStats: [
          { value: '5× Faster', label: 'Campaign turnaround speed' },
          { value: 'Up to 70%', label: 'Lower ad production cost' },
          { value: 'On-Brand', label: 'Matched to your colors & style' },
        ],
        beforeAfter: {
          beforeText:
            'Every seasonal promotion requires expensive new sets or ends up using dull, repetitive graphics.',
          afterText:
            'Within days you get a fresh, cohesive set of banners, lifestyle product scenes, and short promo clips.',
        },
        deliverables: [
          {
            title: 'High-Impact Website & Social Banners',
            desc: 'Clean visual banners that communicate your offer in a single glance.',
          },
          {
            title: 'Custom Lifestyle Scenes for Your Products',
            desc: 'Place your real product into fresh modern interiors, nature, or studio lighting.',
          },
          {
            title: 'Shareable Digital Catalogs',
            desc: 'Clean PDF and mobile-friendly catalogs easy to send on Telegram or WhatsApp.',
          },
          {
            title: 'Short Motion & Promo Clips',
            desc: 'Scroll-stopping short visuals for announcements and ad campaigns.',
          },
        ],
        bestFor: [
          'Online shops with many SKUs',
          'Brands running frequent offers & campaigns',
          'Teams wanting a fresh modern look on a smart budget',
          'Wholesale brands needing quick catalogs',
        ],
        steps: [
          {
            num: '01',
            time: 'Day 1',
            title: 'Share product photos & offer',
            desc: 'Send us your existing product shots, logo, and campaign message.',
          },
          {
            num: '02',
            time: 'Days 2–4',
            title: 'AI generation + human design polish',
            desc: 'Our designers art-direct the visuals and add crisp typography and brand colors.',
          },
          {
            num: '03',
            time: 'Day 5',
            title: 'Review & final export',
            desc: 'We apply your feedback and deliver print- and web-ready files.',
          },
        ],
        faq: [
          {
            q: 'Will the visuals look artificial or messy?',
            a: 'Never. Every image is art-directed, retouched, and typeset by our designers so it looks clean and authentic.',
          },
        ],
      },
    },
  },
};
