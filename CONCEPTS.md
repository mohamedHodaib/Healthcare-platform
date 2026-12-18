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
| JWT decoding | New | بنفك ترميز الـpayload لقراءة بيانات المستخدم. الـbackend مسؤول عن التحقق من صحة الـtoken. | `src/api/tokenStorage.ts` في decodeUser | `JWT payload`, `base64url TextDecoder` |
| Refresh token rotation | New | بنستبدل التوكنات بعد التجديد. احتفظنا بالـaccess في الذاكرة والـrefresh في localStorage لاسترجاع الجلسة بعد reload. | `src/api/httpClient.ts` في rotate و`src/api/tokenStorage.ts` في setTokens | `refresh token rotation`, `localStorage XSS` |
| Shared Promise | New | كذا طلب بيستنى نتيجة عملية واحدة. استخدمناها لمنع تكرار التجديد لما طلبات ترجع 401 مع بعض. | `src/api/httpClient.ts` في refresh | `shared promise`, `single flight token refresh` |

## Task F2 — Auth hardening

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| Session Restore on Startup | New | استرجاع الجلسة عند فتح التطبيق. بنجددها قبل قرار التحويل عشان Reload ما يخرجش المستخدم. | `AuthContext.tsx:restore` | `session restore`, `silent refresh` |
| TypeScript Project References | New | إعدادات بتربط مشاريع TypeScript. استخدمنا tsc -b لفحص التطبيق وإعدادات Vite مع بعض. | `tsconfig.json:references`, `package.json:build` | `tsc -b`, `TypeScript project references` |
| In-memory access token vs localStorage | New | ذاكرة كل Tab بتضيع مع Reload، والتخزين المحلي مشترك وبيدوم. خزّنا فيه refreshToken للاسترجاع وخلّينا accessToken في الذاكرة. راجع Rotation في F1. | `tokenStorage.ts:setTokens` | `in-memory token`, `localStorage persistence` |
| Cross-tab Session Synchronization | New | توحيد الحساب بين التبويبات. بنغيّر رقم الجلسة لمنع إعادة طلب قديم بحساب جديد. | `tokenStorage.ts:setTokens`, `httpClient.ts:request` | `cross tab auth`, `session version` |
| Web Locks API | New | قفل مشترك بين التبويبات. بنقرأ التوكن بعد دخول القفل عشان التبويبين ما يستهلكوش نفس القيمة. | `httpClient.ts:refresh`, `rotate` | `navigator.locks.request`, `Web Locks API` |
| storage event | New | إشعار بتغيير التخزين من Tab تاني. بنستجيب للخروج وتغيير الحساب ونتجاهل التجديد العادي. | `tokenStorage.ts:listenForSessionChanges` | `Window storage event`, `StorageEvent key` |
| Error normalization | New | توحيد أخطاء السيرفر. بنجمع رسائل الحقول ونفصل انقطاع الشبكة عشان نحتفظ بالجلسة لو العطل مؤقت. | `httpClient.ts:ApiError`, `send` | `ProblemDetails`, `fetch network error` |
| AbortController and Promise.race | New | الأول بيلغي الطلب والتانية بتنتظر أول نتيجة. حددنا انتظار الخروج بخمس ثواني حتى أثناء التجديد. | `authApi.ts:logout` | `AbortController`, `Promise.race timeout` |
| Vitest module isolation | New | بنحمّل نسختين مستقلتين من نفس الكود عشان نختبر Tabين بتخزين مشترك. | `auth.test.ts:tab` | `vi.resetModules`, `vi.stubGlobal` |

## شرح Session Restore داخل AuthProvider

راجع Session Restore on Startup في F2. الأمثلة هنا في `src/features/auth/AuthContext.tsx`.

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| useRef | New | بيحتفظ بقيمة بين مرات العرض وتغييرها ما بيطلبش Render. بنحفظ رقم آخر محاولة عشان القديمة ماتغيرش حالة الشاشة. | AuthProvider وrestore | React useRef, useRef mutable value |
| useCallback | New | بيثبّت مرجع الدالة طالما dependencies ثابتة. ده بيمنع إعادة تشغيل Effect الاسترجاع مع كل Render. | restore وretry | React useCallback, useEffect dependencies |
| Effect cleanup | New | دالة React بتشغلها قبل إعادة إعداد الـEffect وعند إزالة المكوّن. بنلغي مستمع التخزين وبنبطل تأثير المحاولات القديمة على الشاشة. | AuthProvider داخل useEffect | React effect cleanup, removeEventListener |

## Task F3.1 — Move tokenStorage into the api layer

- **Dependency Cycle (New)** — بتحصل لما طبقتين يعتمدوا على بعض. نقلنا تخزين الجلسة لـ `api` عشان `features` تستخدمها من غير ما `api` ترجع تعتمد على `features`. راجع `AuthContext.tsx:login` و`api/tokenStorage.ts:setTokens`. بحث عن `circular dependencies` و`dependency direction`.

## Task F3.2 — Login page

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| Controlled inputs | Basic | React بيتحكم في قيمة الحقل. بنحتفظ بالإيميل ونفضّي كلمة المرور عند الفشل. | LoginPage.tsx:LoginPage | React controlled input, useState onChange |
| useMutation | New | بيتابع طلب الدخول ونتيجته. استخدمنا isPending لمنع التكرار وonError لمسح كلمة المرور. راجع TanStack Query في F1. | LoginPage.tsx:handleSubmit | TanStack useMutation, mutation isPending |
| Render-based redirect | New | ظهور user بيحدد عرض Navigate. بنرجع لـstate.from بعد الدخول أو استرجاع الجلسة من غير تحويل مكرر. | LoginPage.tsx:LoginPage وloginHelpers.ts:getRedirectTarget | React Router Navigate, location state |
| Pure functions | Basic | نفس المدخلات بتدي نفس النتيجة من غير تغيير حالة التطبيق. فصلنا رسائل الأخطاء ومسار الرجوع لاختبارهم من غير DOM. | loginHelpers.ts:getLoginErrors وgetRedirectTarget | pure functions, Vitest test.each |
| Test-driven development | New | بنكتب الاختبار قبل التنفيذ. الدوال المؤقتة أثبتت إن الاختبارات بتكتشف النتائج الغلط. | loginHelpers.test.ts:test.each | red green refactor, assertion failure |

## Task F3.2b — getRedirectTarget edge cases

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| Open Redirect | New | تحويل المستخدم لوجهة خارجية من مدخل غير موثوق. اختبرنا رفض الشرطة العكسية في مسار الرجوع. | loginHelpers.ts:getRedirectTarget | open redirect, URL backslash |
| Edge-case testing | Basic | اختبار حدود الشرط، زي قبول /login-help مع رفض /login/x. | loginHelpers.test.ts:redirects | edge case testing, boundary values |
| Mutation testing | New | بنغيّر شرط مؤقتًا عشان نتأكد إن الاختبارات بتكشف الخطأ. جرّبنا أربع تغييرات في مسار الرجوع. | loginHelpers.test.ts:test.each | mutation testing, killed mutant |

## Task F3.2c — i18n foundation

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| Internationalization (i18n) | New | بنفصل مفتاح الرسالة عن صياغتها عشان نفس المفتاح يخدم العربي والإنجليزي. | en.ts:en وar.ts:ar | i18n message keys, translation dictionaries |
| TypeScript satisfies | New | بيفحص توافق القاموس مع النوع المطلوب. استخدمنا مفاتيح en عشان أي ترجمة عربية ناقصة توقف البناء. | en.ts:MessageKey وar.ts:ar | TypeScript satisfies, keyof typeof |
| RTL | New | الكتابة من اليمين للشمال. بنرجع اتجاه العربية عشان الواجهة تستخدمه لاحقًا. | translate.ts:directionOf | HTML dir rtl, CSS logical properties |
| String interpolation | New | استبدال المتغيرات في النص مرة واحدة بدالة عشان قيم زي $& تفضل حرفية. | translate.ts:translate | String replace callback, replacement patterns |
| Own property | New | مفتاح مسجّل على الكائن نفسه. بنستبعد الموروث عشان مايتقريش كترجمة. | translate.ts:translate | Object.hasOwn, prototype inheritance |
| Language detection | New | بنختار اللغة من الإعداد المحفوظ ثم تفضيلات المتصفح، والعربية هي الافتراضية. | translate.ts:detectLanguage | language subtag, navigator.languages |

راجع Pure functions وTest-driven development في F3.2، وMutation testing في F3.2b.

## Task F3.2d — Browser adapters for i18n

| Name | Level | الفكرة واستخدامها هنا | Where | Search keywords |
|---|---|---|---|---|
| Dependency Injection | New | بنمرر التخزين والعنصر كمدخلات عشان نختبرهم ببدائل من غير متصفح. | browser.ts:readStoredLanguage وapplyDocumentLanguage، browser.test.ts:fakeStorage | parameter injection, test fake |
| TypeScript Pick | New | بنختار جزء من نوع موجود عشان كل دالة تطلب بس العملية اللي بتستخدمها. | browser.ts:StorageReader وStorageWriter | TypeScript Pick, utility types |
| Exception handling | Basic | بنمسك خطأ التخزين ونرجع null للقراءة أو false للكتابة عشان اختيار اللغة يقدر يكمل. | browser.ts:readStoredLanguage وstoreLanguage | try catch, storage quota |
| Browser adapter | New | دالة صغيرة بتوصل التخزين أو عنصر الصفحة بقواعد اللغة الموجودة من غير تكرارها. | browser.ts:resolveInitialLanguage وapplyDocumentLanguage | adapter pattern, pure functions |
| HTML lang and dir | New | بنحدد لغة المحتوى واتجاه النص مع بعض عشان النطق والاتجاه يتغيروا مع اختيار المستخدم. | browser.ts:applyDocumentLanguage | HTML lang attribute, HTML dir attribute |

راجع Pure functions وTest-driven development في F3.2، وMutation testing في F3.2b، وLanguage detection وRTL في F3.2c.
