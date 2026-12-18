# خريطة التطبيق

## نقطة البداية والطبقات

- `src/main.tsx` بيبدأ React في StrictMode. `app/App.tsx` بيركب Providers حوالين Router. `app/providers.tsx` بيوفر QueryClient وAuthProvider.
- `app/router.tsx` بيحمي / عن طريق ProtectedRoute. مسار /login وصفحة * متاحين للجميع. `pages/LoginPage.tsx` فيها نموذج الدخول، وHomePage وNotFoundPage مؤقتين. `components/` للمكونات المشتركة.
- الصفحات توصل للجلسة عن طريق `features/auth/useAuth.ts`. AuthProvider بيشترك في tokenStorage وبيتحكم في استرجاع الجلسة. ProtectedRoute بيتحقق من وجود أي دور مسموح.
- `api/types.ts` عقد البيانات ومسارات /api. عنوان VITE_API_BASE_URL هو المضيف بس. `authApi.ts` لعمليات الحساب و`httpClient.ts` لإرسال الطلبات وتوحيد الأخطاء وتجديد الجلسة.
- اتجاه الاعتماد هو `pages -> features -> api`. ملف `api/tokenStorage.ts` مسؤول عن تخزين الجلسة وبيستورد من `./types` فقط.
- `api/__tests__/auth.test.ts` بيختبر الكود باستخدام Vitest ونسختين مستقلتين من الوحدات بنفس localStorage وقفل مشترك.
- `features/auth/loginHelpers.ts` بيجمع رسائل الدخول وبيحدد مكان كل خطأ ومسار الرجوع. `features/auth/__tests__/loginHelpers.test.ts` بيختبر الدوال من غير DOM.

## الترجمة

- `i18n/en.ts` بيحدد مفاتيح الرسائل و`i18n/ar.ts` بيطابقها وقت الفحص. اختبارات `i18n/__tests__/translate.test.ts` بتراجع المفاتيح والمتغيرات وأسماء اللغات.
- `i18n/translate.ts` مستقل عن React وAPI. detectLanguage بيفضّل اللغة المخزنة ثم أول لغة متصفح مدعومة ثم العربية. directionOf بيرجع اتجاه الكتابة. translate بيبحث بالترتيب ويعوّض المتغيرات مرة واحدة أو بيرجع المفتاح لو الترجمة غايبة.
- `i18n/browser.ts` بياخد التخزين وعنصر الصفحة كمدخلات. resolveInitialLanguage بيمرر نتيجة readStoredLanguage إلى detectLanguage. لو القراءة فشلت بيرجع للقواعد العادية من غير قيمة محفوظة. storeLanguage بيحفظ تحت `language` وبيرجع false لو الحفظ فشل.
- applyDocumentLanguage بيحدّث lang وdir مع بعض باستخدام directionOf. `i18n/__tests__/browser.test.ts` بيختبر الدوال بتخزين بديل وعنصر بسيط من غير DOM. الواجهة وloginHelpers لسه مش مربوطين بالترجمة.

## المسارات الرئيسية

1. `LoginPage.handleSubmit` بيشغّل `useMutation` بدالة login من useAuth. عند الفشل بنمسح كلمة المرور وبنعرض رسائل getLoginErrors. عند النجاح AuthProvider.login بيحفظ AuthResult عن طريق setTokens. لما user يظهر، Navigate بيرجع للمسار الداخلي اللي ProtectedRoute حفظه في state.from أو للصفحة الرئيسية. التسجيل متاح في طبقة API فقط. التحقق من التوقيع مسؤولية السيرفر.
2. البداية: restore بيطلب refresh لو التوكن موجود. ProtectedRoute بيستنى، وبعدها بيعرض الصفحة أو بيحوّل لـ/login مع الموقع الأصلي. تعذر الاتصال بيسمح بـRetry.
3. عند 401: request بيستبعد الدخول والتسجيل والتجديد. باقي الطلبات بتشارك Promise داخل التبويب. refresh بيستخدم Web Locks لو متاح وrotate بيقرأ أحدث توكن جوه القفل. بدون Web Locks مفيش ضمان للتسلسل بين التبويبات.
4. نجاح التجديد بنفس الحساب بيسمح بإعادة واحدة بجسم جديد. تغيير الحساب بيوقف الإعادة بـSessionChanged. رفض التجديد بـ400 أو 401 بيمسح الجلسة المعنية. أخطاء الاتصال والسيرفر بتوصل للمستدعي وبتسيب التوكن محفوظ.
5. الخروج: authApi.logout بيبعت Bearer وبيقرأ refreshToken في كل محاولة. بعد خمس ثواني على الأكثر بينهي الانتظار وبينضف الجلسة المحلية في finally مع حماية الحساب الأحدث.
6. التبويبات: listenForSessionChanges بيمسح الذاكرة عند إزالة refreshToken، وبيطلب استرجاع الجلسة لما sessionUserId يتغير لحساب مختلف. دوران التوكن وحده مش بيعمل refresh تاني. AuthProvider بيلغي الاشتراك عند الخروج من الشجرة.
