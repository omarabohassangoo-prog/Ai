# دليل النشر السريع على منصة Vercel / Vercel Deployment Guide

**المشروع:** منصة الذكاء الاصطناعي الفائق (Super AI Enterprise Platform)  
**المؤسس والمهندس الرئيسي:** عمر أبو حسن (Omar Abo Hassan)  
**البريد الإلكتروني:** omarabohassangoo@gmail.com  

تم تهيئة المشروع بملف `vercel.json` جاهز للنشر المباشر بنقرة واحدة (1-Click Deployment) مع دعم كامل لإعادة التوجيه (SPA Routing) والتخزين المؤقت للأصول السريعة.

---

## 🚀 الطريقة الأولى: النشر عبر لوحة تحكم Vercel (مستحسن)

1. ارفع المشروع إلى حسابك على **GitHub**.
2. سجّل الدخول إلى موقع [Vercel](https://vercel.com).
3. اضغط على **"Add New Project"** ثم اختر مستودع المشروع من GitHub.
4. سيتعرف Vercel تلقائياً على إعدادات المشروع:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `./`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`
5. اضغط على **"Deploy"**، وسيعمل الموقع فوراً برابط عالمي سريع ومؤمّن بشهادة SSL مجانية.

---

## ⚡ الطريقة الثانية: النشر عبر Vercel CLI (سطر الأوامر)

إذا كنت تفضل النشر مباشرة من جهازك أو بيئة التطوير:

```bash
# تثبيت أداة Vercel عالمياً
npm install -g vercel

# تسجيل الدخول
vercel login

# النشر التجريبي
vercel

# النشر على النطاق النهائي للإنتاج (Production)
vercel --prod
```

---

## 🌐 ربط نطاق مخصص (Custom Domain)

1. في لوحة تحكم Vercel، انتقل إلى **Settings > Domains**.
2. أضف نطاقك المخصص (مثل `ai.yourcompany.com` أو `omarabohassan.com`).
3. اضبط سجلات DNS (CNAME أو A Record) كما يطلب Vercel.
