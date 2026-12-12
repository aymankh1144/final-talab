# طلباتك بلس (Talabatuk Plus Web Platform)

منصة ويب موحدة باللغة العربية (`RTL`) تجمع بين:
- **واجهة الزبائن الرئيسية (`/`)**: استعراض التطبيق، العروض الحصرية المتحركة، فيديوهات الشرح (`Reels 9:16` و `16:9`)، وشعارات المطاعم الشريكة.
- **انضمام المطاعم والمتاجر (`/partner/join`)**: نموذج تقديم طلبات الشراكة عبر بوت تيليغرام أو الواتساب.
- **بوابة الكباتن (`/captain`, `/captain/join`, `/captain/info`, `/captain/success`)**: تعريف مزايا العمل وتقديم طلبات السائقين.
- **لوحة التحكم (`/admin`)**: إدارة الإعدادات العامة، العروض، فيديوهات الشرح (مع الرفع المباشر)، المطاعم، ولقطات شاشة التطبيق.

## المتطلبات والتشغيل المحلي

- Node.js 20+

```bash
npm install
cp .env.example .env
# عدّل ADMIN_PASSWORD و BOT_TOKEN في .env قبل التشغيل
npm start
```

يعمل الخادم افتراضياً على المنفذ `3003` (أو قيمة `PORT` من البيئة).

## متغيرات البيئة

| المتغير | الوصف | مطلوب |
|---|---|---|
| `ADMIN_PASSWORD` | كلمة مرور الدخول للوحة `/admin` (بدونها تتعطل واجهات الإدارة) | نعم في الإنتاج |
| `BOT_TOKEN` | توكن بوت تيليغرام لاستقبال طلبات الكباتن والمطاعم | لإرسال تيليغرام |
| `PORT` | منفذ الاستماع للخادم (افتراضي `3003`) | اختياري |
| `NODE_ENV` | بيئة التشغيل (`production` في النشر) | مستحسن |
| `TRUST_PROXY` | عدد طبقات البروكسي (`1` خلف Nginx/Caddy، أو `0` افتراضياً دون بروكسي) | حسب الـ VPS |
| `DATA_DIR` | مسار خارجي لملفات JSON لتفادي تعارض `git pull` على السيرفر | اختياري |
| `UPLOADS_DIR` | مسار خارجي لحفظ وعرض الفيديوهات ولقطات الشاشة المرفوعة (`/uploads/...`) | اختياري |

## الاختبارات والفحص

```bash
npm test   # تشغيل كافة اختبارات Node test runner
npm run lint # فحص صياغة JavaScript للخادم والواجهة
```

## بنية المشروع

```text
server.js              # نقطة تشغيل Express وتوجيه المسارات
lib/
  storage.js           # قراءة JSON الصارمة والكتابة الذرية (Atomic Write)
  validation.js        # التحقق من المدخلات والصلاحيات وتصفية الإعدادات العامة
  rate-limit.js        # حماية مسارات الدخول والطلبات من الإغراق
  telegram.js          # تنسيق وإرسال رسائل تيليغرام بترميز HTML الآمن
  upload.js            # معالجة رفع الفيديوهات ولقطات الشاشة
public/                # صفحات HTML، التنسيقات، والسكربتات المعيارية (ES Modules)
data/                  # ملفات البيانات الأولية (settings, offers, videos, restaurants, screenshots)
tests/                 # اختبارات الوحدة والتكامل والأمان
```

## دليل النشر والتشغيل على VPS

### 1. تجهيز الكود والاعتماديات

```bash
git clone https://github.com/aymankh1144/final-talab.git
cd final-talab
npm ci --omit=dev
```

### 2. تجهيز مجلدات البيانات والرفع خارج مجلد Git

حتى لا تتعارض تعديلات لوحة التحكم (`/admin`) والملفات المرفوعة مع `git pull` مستقبلاً:

```bash
sudo mkdir -p /var/lib/talabatuk-plus/data /var/lib/talabatuk-plus/uploads/videos /var/lib/talabatuk-plus/uploads/screenshots
sudo chown -R "$USER":"$USER" /var/lib/talabatuk-plus

# نسخ البيانات الأولية إلى DATA_DIR قبل أول تشغيل (إلزامي لكي لا يبدأ الموقع فارغاً)
cp -n data/*.json /var/lib/talabatuk-plus/data/

# (اختياري) نسخ أي لقطات أو فيديوهات مرفوعة سابقاً من لوحة الإدارة إلى UPLOADS_DIR
cp -n public/assets/screenshots/* /var/lib/talabatuk-plus/uploads/screenshots/ 2>/dev/null || true
cp -n public/assets/videos/* /var/lib/talabatuk-plus/uploads/videos/ 2>/dev/null || true
```

> **ملاحظة:** الملفات الأساسية الموجودة مسبقاً في `public/assets/` (مثل `tutorial-reel.mp4` واللقطات الافتراضية) تبقى متوفرة عبر `/assets/...`، بينما تُحفظ أي ملفات جديدة تُرفع من `/admin` داخل `UPLOADS_DIR` وتُخدم عبر `/uploads/...`.

### 3. ضبط ملف `.env`

```bash
cp .env.example .env
```

اضبط القيم التالية في `.env`:

```env
NODE_ENV=production
PORT=3003
BOT_TOKEN=توكن_بوت_تيليغرام_الحقيقي
ADMIN_PASSWORD=كلمة_مرور_قوية_جداً

# استخدم 1 إذا كان التطبيق خلف Nginx أو Caddy، و 0 إذا كان مكشوفاً مباشرة
TRUST_PROXY=1

DATA_DIR=/var/lib/talabatuk-plus/data
UPLOADS_DIR=/var/lib/talabatuk-plus/uploads
```

### 4. إعداد Reverse Proxy (Nginx مثال)

إذا كنت تستخدم Nginx أمام المنفذ `3003`، فعّل تمرير عنوان IP الحقيقي وارفع حد حجم الرفع للسماح برفع فيديوهات الشرح حتى `100MB`:

```nginx
client_max_body_size 110M;

location / {
    proxy_pass http://127.0.0.1:3003;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

> تنبيه: إذا نسيت `TRUST_PROXY=1` خلف Nginx، سيرى السيرفر جميع الزوار بعنوان `127.0.0.1` وقد يُحظر الجميع عند تجاوز حد المحاولات (`429`). وإذا لم يكن هناك Proxy أمام السيرفر اترك `TRUST_PROXY=0`.

### 5. التشغيل المستمر وتحديث الكود لاحقاً

```bash
# مثال باستخدام PM2
pm2 start server.js --name talabatuk-plus
pm2 save

# عند تحديث النسخة لاحقاً من GitHub:
git pull origin main
npm ci --omit=dev
pm2 restart talabatuk-plus
```

### 6. قائمة التحقق بعد التشغيل مباشرة

- [ ] فتح الصفحات الرئيسية (`/`, `/partner/join`, `/captain`, `/captain/join`, `/captain/info`, `/admin`) والتأكد من عدم وجود أخطاء في Console أو تحميل التنسيقات (`cdn.tailwindcss.com`).
- [ ] الدخول إلى `/admin` بكلمة المرور الجديدة وإضافة/تعديل عنصر تجريبي ثم التأكد من حفظه في `/var/lib/talabatuk-plus/data/`.
- [ ] إرسال **طلب كابتن** تجريبي و**طلب شريك** تجريبي من الموقع المباشر والتأكد من وصول الرسائل فعلياً إلى مجموعات تيليغرام.
- [ ] تجربة تشغيل فيديو الشرح وفيديو يوتيوب على الصفحة الرئيسية.
