# كتابي 📚 — تطوير: مريان بلال
© جميع حقوق الطبع والنشر محفوظة حصريًا لصالح مريان بلال

## 1) إعداد Firebase (مجاني)
1. اذهب إلى console.firebase.google.com وأنشئ مشروعًا جديدًا.
2. Build > Firestore Database > Create database (وضع Production).
3. Build > Authentication > Get started > فعّل Email/Password، ثم من تبويب Users أضف حسابك (هو حساب الأدمن الوحيد).
4. Project settings > Your apps > أضف تطبيق ويب (</>) وانسخ الإعدادات إلى ملف firebase-config.js.
5. Firestore > Rules: الصق محتوى firestore.rules بعد استبدال PUT_YOUR_ADMIN_EMAIL_HERE ببريدك، ثم Publish.
6. Authentication > Settings > Authorized domains: أضف  USERNAME.github.io

## 2) النشر على GitHub Pages
1. أنشئ مستودعًا جديدًا (Public) وارفع كل الملفات إلى الجذر.
2. Settings > Pages > Source: Deploy from a branch > main / (root).
3. الموقع: https://USERNAME.github.io/REPO/  ولوحة التحكم: .../admin.html

## 3) ملفات PDF
- رابط Google Drive (شارك الملف: Anyone with the link) أو رابط مباشر، أو ارفع الملف داخل مجلد pdfs/ واكتب pdfs/اسم.pdf
