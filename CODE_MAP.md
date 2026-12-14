# خريطة التطبيق

## نقطة البداية والطبقات

- `src/main.tsx` بيبدأ React في StrictMode. `app/App.tsx` بيركب Providers حوالين Router. `app/providers.tsx` بيوفر QueryClient وAuthProvider.
- `app/router.tsx` بيحمي / عن طريق ProtectedRoute. مسار /login وصفحة * متاحين للجميع. `pages/` فيها صفحات مؤقتة و`components/` للمكونات المشتركة.
- الصفحات توصل للجلسة عن طريق `features/auth/useAuth.ts`. AuthProvider بيشترك في tokenStorage وبيتحكم في استرجاع الجلسة. ProtectedRoute بيتحقق من وجود أي دور مسموح.
- `api/types.ts` عقد البيانات ومسارات /api. عنوان VITE_API_BASE_URL هو المضيف بس. `authApi.ts` لعمليات الحساب و`httpClient.ts` لإرسال الطلبات وتوحيد الأخطاء وتجديد الجلسة.
- اتجاه الاعتماد: pages -> features -> api -> storage. ملف `features/auth/tokenStorage.ts` طبقة تخزين حتى لو مكانه في features. بيستورد تعريفات وclaims من types فقط، ومش بيستدعي HTTP أو React.
- `api/__tests__/auth.test.ts` بيختبر الكود باستخدام Vitest ونسختين مستقلتين من الوحدات بنفس localStorage وقفل مشترك.

## المسارات الرئيسية

1. الدخول والتسجيل: authApi.login/register بيرجعوا AuthResult. AuthProvider.login بيحفظ النتيجة بعد فحص JWT عن طريق setTokens. التسجيل متاح في طبقة API فقط. التحقق من التوقيع مسؤولية السيرفر.
2. البداية: restore بيطلب refresh لو التوكن موجود. ProtectedRoute بيستنى، وبعدها بيعرض الصفحة أو بيحوّل لـ/login مع الموقع الأصلي. تعذر الاتصال بيسمح بـRetry.
3. عند 401: request بيستبعد الدخول والتسجيل والتجديد. باقي الطلبات بتشارك Promise داخل التبويب. refresh بيستخدم Web Locks لو متاح وrotate بيقرأ أحدث توكن جوه القفل. بدون Web Locks مفيش ضمان للتسلسل بين التبويبات.
4. نجاح التجديد بنفس الحساب بيسمح بإعادة واحدة بجسم جديد. تغيير الحساب بيوقف الإعادة بـSessionChanged. رفض التجديد بـ400 أو 401 بيمسح الجلسة المعنية. أخطاء الاتصال والسيرفر بتوصل للمستدعي وبتسيب التوكن محفوظ.
5. الخروج: authApi.logout بيبعت Bearer وبيقرأ refreshToken في كل محاولة. بعد خمس ثواني على الأكثر بينهي الانتظار وبينضف الجلسة المحلية في finally مع حماية الحساب الأحدث.
6. التبويبات: listenForSessionChanges بيمسح الذاكرة عند إزالة refreshToken، وبيطلب استرجاع الجلسة لما sessionUserId يتغير لحساب مختلف. دوران التوكن وحده مش بيعمل refresh تاني. AuthProvider بيلغي الاشتراك عند الخروج من الشجرة.
