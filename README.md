# هوشیار سازمانی (هوش‌یار سازمانی / HooshYar AI) — مصطفی امیری

وب‌سایت رسمی **هوشیار سازمانی (HooshYar AI)** به بنیان‌گذاری **مصطفی امیری (Mostafa Amiri)** — متخصص هوش مصنوعی، اتوماسیون کسب‌وکار، طراحی دستیارهای هوشمند تلگرام و تولید محتوای تکنولوژی.

🌐 **وب‌سایت رسمی:** [https://hooshyar-ai.pages.dev/](https://hooshyar-ai.pages.dev/)
🛒 **فروشگاه ابزارهای هوش مصنوعی (کارمند هوشمندتو انتخاب کن!):** [https://hooshyar-ai.pages.dev/shop](https://hooshyar-ai.pages.dev/shop)
👤 **معرفی مصطفی امیری و هوشیار سازمانی:** [https://hooshyar-ai.pages.dev/about](https://hooshyar-ai.pages.dev/about)
✈️ **ربات هوشمند ۲۴ ساعته تلگرام (هوش‌آوا):** [@hoshyar_helpbot](https://t.me/hoshyar_helpbot)

---

## بخش‌های اصلی وب‌سایت

- **فروشگاه ابزارهای AI:** [hooshyar-ai.pages.dev/shop](https://hooshyar-ai.pages.dev/shop) — اکانت و اشتراک بیش از ۳۷ ابزار هوش مصنوعی (ChatGPT Plus، Gemini AI Pro، Claude Pro، Cursor، Grok، ElevenLabs، CapCut Pro، Adobe و …)
- **مشاور هوشمند شغل با AI:** [hooshyar-ai.pages.dev/ai-advisor](https://hooshyar-ai.pages.dev/ai-advisor) — معرفی رایگان ابزارهای هوش مصنوعی متناسب با شغل شما
- **تعرفه‌های اتوماسیون و ربات تلگرام (شروع از ۱۸ میلیون تومان):** [hooshyar-ai.pages.dev/pricing](https://hooshyar-ai.pages.dev/pricing)
- **نمونه‌کارها (از جمله پروژه زنده جت اکانت):** [hooshyar-ai.pages.dev/cases](https://hooshyar-ai.pages.dev/cases)
- **تست زنده دستیار صوتی سه‌بعدی هوش‌آوا:** [hooshyar-ai.pages.dev/live-demo](https://hooshyar-ai.pages.dev/live-demo)
- **مجله و مقاله‌های روزانه هوش مصنوعی:** [hooshyar-ai.pages.dev/blog](https://hooshyar-ai.pages.dev/blog)
- **رزرو مشاوره رایگان ۳۰ دقیقه‌ای:** [hooshyar-ai.pages.dev/contact](https://hooshyar-ai.pages.dev/contact)

---

## کانال‌ها و شبکه‌های رسمی مصطفی امیری

- ▶️ **یوتیوب:** [youtube.com/@mostafa.amirii](https://www.youtube.com/@mostafa.amirii)
- 🎬 **آپارات:** [aparat.com/musioamirii](https://www.aparat.com/musioamirii)
- 📸 **اینستاگرام:** [instagram.com/musioamiri](https://www.instagram.com/musioamiri)
- ✈️ **تلگرام:** [t.me/hoshyar_helpbot](https://t.me/hoshyar_helpbot)

---

## ساختار فنی پروژه

- `public/`: فایل‌های استاتیک دوزبانه (فارسی/انگلیسی، Light/Dark) منتشرشده روی **Cloudflare Pages** (`hooshyar-ai.pages.dev`) همراه با نسخه پشتیبان **GitHub Pages**.
- `workers/telegram-bot/`: ورکر کلودفلر ربات `@hoshyar_helpbot` (مغز هوش مصنوعی متنی و صوتی، مینی‌اپ، Mini-CRM، فروشگاه و پنل مدیریت).
- `scripts/`: اسکریپت‌های خودکارسازی انتشار روزانه مقالات (`publish-post.mjs`، `auto-generate-post.mjs`) و همگام‌سازی روزانه قیمت‌های فروشگاه (`sync-shop-prices.mjs`).
