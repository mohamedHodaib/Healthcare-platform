## Task F1 — Frontend scaffold (Vite + React + TypeScript + Router + TanStack Query + Auth plumbing)

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| AGENTS.md | Basic | ملف تعليمات المشروع. ثبّتنا فيه طريقة الشرح والـstack المتفق عليه. | `AGENTS.md` في الجذر | `AGENTS.md`, `Codex project instructions` |
| Vite + TypeScript | Basic | Vite بيشغّل التطبيق وTypeScript بيفحص الأنواع. فعّلنا strict واستخدمنا @ لاختصار مسارات src. | `vite.config.ts` في defineConfig و`tsconfig.app.json` في compilerOptions | `Vite resolve alias`, `TypeScript strict` |
| Environment variables | New | إعدادات بتتحدد وقت التشغيل المحلي أو البناء. قرأنا عنوان الـAPI ووقفنا التطبيق لو ناقص. | `src/api/httpClient.ts` عند baseUrl | `Vite import.meta.env`, `VITE_ prefix` |
| React Router | New | بيختار الصفحة حسب الرابط. ProtectedRoute بيستنى استرجاع الجلسة وبيفحص الدور لو مطلوب. | `src/app/router.tsx` في Router و`src/features/auth/ProtectedRoute.tsx` في ProtectedRoute | `React Router Outlet`, `React Router Navigate` |
| TanStack Query | New | بيدير بيانات السيرفر والـcache. جهّزنا إعادة محاولة واحدة ووقفنا إعادة الطلب عند الرجوع للنافذة. | `src/app/providers.tsx` في Providers وclient | `QueryClientProvider`, `refetchOnWindowFocus` |
| React Context | Basic | بيشارك بيانات بين الـcomponents. استخدمناه عشان الصفحات توصل للمستخدم وعمليات الدخول والخروج. | `src/features/auth/AuthContext.tsx` في AuthProvider و`useAuth.ts` في useAuth | `React createContext`, `React useContext` |
| useSyncExternalStore | New | بيربط React ببيانات خارجها. بيحدّث الواجهة لما الـHTTP client يمسح الجلسة. | `src/features/auth/AuthContext.tsx` في AuthProvider و`tokenStorage.ts` في subscribe | `React useSyncExternalStore`, `getSnapshot subscribe` |
| Fetch API | Basic | بيبعت HTTP requests. وحّدنا إرسال JSON وقراءة الأخطاء في ApiError. | `src/api/httpClient.ts` في send وrequest | `fetch response.ok`, `TypeScript custom Error` |
| JWT decoding | New | بنفك ترميز الـpayload لقراءة بيانات المستخدم. الـbackend مسؤول عن التحقق من صحة الـtoken. | `src/features/auth/tokenStorage.ts` في decodeUser | `JWT payload`, `base64url TextDecoder` |
| Refresh token rotation | New | بنستبدل التوكنات بعد التجديد. احتفظنا بالـaccess في الذاكرة والـrefresh في localStorage لاسترجاع الجلسة بعد reload. | `src/api/httpClient.ts` في rotate و`src/features/auth/tokenStorage.ts` في setTokens | `refresh token rotation`, `localStorage XSS` |
| Shared Promise | New | كذا طلب بيستنى نتيجة عملية واحدة. استخدمناها لمنع تكرار التجديد لما طلبات ترجع 401 مع بعض. | `src/api/httpClient.ts` في refresh | `shared promise`, `single flight token refresh` |
