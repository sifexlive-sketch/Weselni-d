# دليل رفع تطبيق Weselni dz إلى Google Cloud

تم تجهيز التطبيق ليكون جاهزاً مباشرةً للرفع والنشر على **Google Cloud Run** أو أي استضافة حاويات (Docker).

## الملفات الجاهزة للنشر
- `Dockerfile` — يبني التطبيق ويُشغّله على المنفذ `8080`.
- `server.mjs` — خادم Express خفيف يخدم التطبيق الرئيسي (`/`) ولوحة الإدارة (`/admin`).
- `.dockerignore` — يستثني الملفات المحلية غير الضرورية.
- `cloudbuild.yaml` — إعداد البناء والنشر التلقائي إلى Cloud Run.
- `supabase/schema.sql` — مخطط قاعدة البيانات وسياسات الأمان (RLS).
- `.env.example` — أسماء المتغيرات المطلوبة دون أي أسرار.

## طريقة الرفع إلى Google Cloud Run (خطوة واحدة)

من داخل مجلد المشروع بعد فك الضغط:

```bash
gcloud run deploy weselni-dz \
  --source . \
  --region europe-west1 \
  --allow-unauthenticated \
  --set-build-env-vars="VITE_GOOGLE_MAPS_API_KEY=YOUR_MAPS_KEY,VITE_SUPABASE_URL=YOUR_SUPABASE_URL,VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_KEY"
```

## بعد النشر
1. أضف رابط Cloud Run الناتج داخل **Authorized Domains** في Firebase Authentication و**Authorized JavaScript origins** في Google Cloud OAuth.
2. أضف رابط Cloud Run إلى قيود **HTTP referrers** لمفتاح `VITE_GOOGLE_MAPS_API_KEY`.
3. تأكد من تشغيل ملف `supabase/schema.sql` داخل Supabase SQL Editor.
