# What the demo says when a feature needs a backend

The demo answers every request in the browser. A few features genuinely need a
server or a provider: e-mail, file storage, PDF rendering by the server, camera
enrolment, AI and video rooms. Those routes answer with HTTP 400 and the code
`DEMO_UNSUPPORTED`, carrying **one short, friendly sentence** in the language the
page is using. The client shows that sentence as written (the demo wiring in
`scripts/wiring.mjs` teaches `lib/errors.js` to prefer it), so nothing reads like
a crash and no status code or request id reaches the visitor.

## No network

The demo's client (`src/demo/httpClient.js`) has no axios, no base URL and no
transport: every request is answered by `src/demo/mockApi.js`. A demo-only guard
(`src/demo/networkGuard.js`) blocks any stray `fetch` or XHR aimed at another
origin, logs it in development, and answers with the demo's own sentence
("This part of the demo does not call another website.") instead of failing.
`npm run check` enforces this: it fails on any bundle URL that is not a font or
a documentation link, and drives the production build with every request
outside the page blocked, for both regions and all three roles.

## Currency

Both demo regions start in **USD**. The region chooses the company, people,
weekend and sample data; it no longer chooses money. Money can be changed in
**Organization → Regional and money → Currency**, using the real app's own
control and its full `Intl` currency list.

What the real app does when an admin changes the company currency: it writes
only `company.currency` (and display preferences). It **does not convert** any
stored amount. Salaries, payslips and payroll runs keep their numbers; a
payslip PDF keeps the currency stored on that payslip, and a new run picks up
the new company currency. The real server refuses a currency change once a
payroll run is finalized (`updateCompanySettings` in
`server/src/services/settingsService.js`), because a final run must not be
relabelled retroactively; the settings screen says “Changing currency does not
convert salaries already entered.”

The demo mirrors the relabel-and-reformat behaviour: every number stays
exactly as stored. Because its payroll history is illustrative and has no legal
meaning, the demo does not carry the finalized-run lock, and it relabels its
sample payslips and runs at the same time so every screen, PDF and CSV agrees
with the chosen currency. Nothing converts and no exchange rate is used.

`?currency=AED` (any supported code) presets the currency for that visit;
an unknown code is ignored. The choice is remembered for the browser session,
“Reset demo data” returns to USD, and an explicit settings save persists the
chosen currency under the `demo:` keys. The Demo tools menu shows the current
currency and, for an admin, a link to the settings screen.

The shared formatter takes each currency's decimals from `Intl` (two by
default, three for KWD, BHD and OMR). In Arabic the amount and its ISO code are
one isolated, no-break run, so RTL cannot separate them.

The source of truth for both languages is `src/demo/unavailable.js`; this page
mirrors it. Each sentence says what the live product would do in that spot.

## Account and sign-in

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `changePassword` | `POST /auth/change-password` | In the live product, you would set a new password here. | في النسخة الكاملة، يمكنك تعيين كلمة مرور جديدة هنا. |
| `forgotPassword` | `POST /auth/forgot-password` | In the live product, this e-mails you a link to reset your password. | في النسخة الكاملة، نرسل إلى بريدك رابطًا لإعادة تعيين كلمة المرور. |
| `resetPassword` | `POST /auth/reset-password` | In the live product, this link sets a new password from your e-mail. | في النسخة الكاملة، يفتح هذا الرابط صفحة لتعيين كلمة مرور جديدة من بريدك. |
| `twoFactorSetup` | `POST /auth/2fa/setup` | In the live product, this connects an authenticator app to your account. | في النسخة الكاملة، يربط هذا الخيار تطبيق مصادقة بحسابك. |
| `twoFactorEnable` | `POST /auth/2fa/enable` | In the live product, this turns on two-step verification with your app code. | في النسخة الكاملة، يفعّل هذا الخيار التحقق بخطوتين برمز تطبيقك. |
| `twoFactorDisable` | `POST /auth/2fa/disable` | In the live product, this turns off two-step verification after your code. | في النسخة الكاملة، يوقف هذا الخيار التحقق بخطوتين بعد إدخال رمزك. |
| `twoFactorVerify` | `POST /auth/2fa/verify` | In the live product, your authenticator code is checked here at sign-in. | في النسخة الكاملة، نتحقق من رمز تطبيق المصادقة عند تسجيل الدخول. |
| `verifyOtp` | `POST /auth/verify-otp` | In the live product, the six-digit code from your e-mail is checked here. | في النسخة الكاملة، نتحقق هنا من الرمز المكوّن من ستة أرقام الذي يصلك بالبريد. |
| `invitationView` | `GET /auth/invitation/:token` | In the live product, this opens the invitation sent to your e-mail. | في النسخة الكاملة، يفتح هذا الرابط الدعوة المرسلة إلى بريدك. |
| `invitationAccept` | `POST /auth/invitation/accept` | In the live product, this creates your account from the invitation. | في النسخة الكاملة، ينشئ هذا الخيار حسابك من الدعوة. |
| `companySetup` | `POST /setup` | In the live product, this first-run wizard creates your company workspace. | في النسخة الكاملة، ينشئ معالج الإعداد الأول مساحة عمل شركتك. |

## People and organisation

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `employeeExportLink` | `POST /employees/export-link` | In the live product, this creates a private download link for the employee list. | في النسخة الكاملة، ينشئ هذا الخيار رابط تنزيل خاصًا بقائمة الموظفين. |
| `holidayTemplate` | `GET /holidays/calendars/:id/template` | In the live product, this downloads the spreadsheet for importing holidays. | في النسخة الكاملة، ينزّل هذا الخيار جدولًا لاستيراد العطلات. |
| `holidayImport` | `POST /holidays/calendars/:id/import` | In the live product, this uploads your holiday spreadsheet into the calendar. | في النسخة الكاملة، يرفع هذا الخيار جدول العطلات إلى التقويم. |
| `faceEnrol` | `POST /attendance/face/enroll` | Face enrolment needs the live service; in the full product your camera creates a private template here. | تسجيل الوجه يحتاج إلى الخدمة الكاملة؛ في النسخة الكاملة تنشئ الكاميرا قالبًا خاصًا هنا. |
| `faceRemove` | `DELETE /attendance/face/enroll`, `DELETE /attendance/face/:employeeId/enroll` | In the live product, this deletes the stored face template for good. | في النسخة الكاملة، يحذف هذا الخيار قالب الوجه المحفوظ نهائيًا. |

## Attendance and leave

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `leaveAttachment` | `GET /leave/requests/:id/attachment` | In the live product, this downloads the file attached to the leave request. | في النسخة الكاملة، ينزّل هذا الخيار الملف المرفق بطلب الإجازة. |
| `leaveRollover` | `POST /leave/rollover/run` | In the live product, this carries unused leave into the next year. | في النسخة الكاملة، ينقل هذا الخيار الإجازات غير المستخدمة إلى العام التالي. |

## Payroll

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `payrollRegisterPdf` | `GET /payroll/runs/:id/register.pdf` | In the live product, this builds the signed payroll register as a PDF. | في النسخة الكاملة، ينشئ هذا الخيار كشف الرواتب الموقّع بصيغة PDF. |
| `payslipDownloadLink` | `POST /payroll/payslips/:id/download-link` | In the live product, this creates a secure one-time link to the payslip. | في النسخة الكاملة، ينشئ هذا الخيار رابطًا آمنًا لمرة واحدة لقسيمة الراتب. |
| `payrollPreview` | `GET /payroll/preview` | In the live product, this dry-runs payroll before you approve it. | في النسخة الكاملة، يحسب هذا الخيار الرواتب تجريبيًا قبل اعتمادها. |
| `payrollRulesImport` | `POST /payroll/rules/import` | In the live product, this imports your payroll rules from a spreadsheet. | في النسخة الكاملة، يستورد هذا الخيار قواعد الرواتب من جدول. |

## Users and privacy

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `userPasswordReset` | `POST /users/:id/reset-password` | In the live product, this sends the user a temporary password by e-mail. | في النسخة الكاملة، يرسل هذا الخيار إلى المستخدم كلمة مرور مؤقتة بالبريد. |
| `myDataExport` | `GET /me/data-export` | In the live product, this packages everything stored about you for download. | في النسخة الكاملة، يجمع هذا الخيار كل بياناتك المحفوظة في ملف للتنزيل. |
| `employeeDataExport` | `GET /employee-privacy/:id/data-export` | In the live product, this exports one employee's data for a privacy request. | في النسخة الكاملة، يصدّر هذا الخيار بيانات موظف واحد لطلب خصوصية. |
| `employeeDataExportPdf` | `GET /employee-privacy/:id/data-export/pdf` | In the live product, this prints the same privacy export as a PDF. | في النسخة الكاملة، يطبع هذا الخيار تصدير الخصوصية نفسه بصيغة PDF. |
| `retentionRun` | `POST /retention/run` | In the live product, this deletes records older than your retention policy. | في النسخة الكاملة، يحذف هذا الخيار السجلات الأقدم من سياسة الاحتفاظ. |

## Meetings

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `meetingJoin` | `POST /meetings/:id/join` | In the live product, this opens the video room for the meeting. | في النسخة الكاملة، يفتح هذا الخيار غرفة الفيديو للاجتماع. |
| `meetingLeave` | `POST /meetings/:id/leave` | In the live product, this leaves the call and saves the meeting notes. | في النسخة الكاملة، ينهي هذا الخيار المكالمة ويحفظ ملاحظات الاجتماع. |
| `meetingCalendar` | `GET /meetings/:id/calendar.ics` | In the live product, this downloads the meeting as a calendar file. | في النسخة الكاملة، ينزّل هذا الخيار الاجتماع كملف تقويم. |

## Assistant

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `aiChat` | `POST /ai/chat` | The assistant needs the live AI service; the full product answers questions about your data here. | يحتاج المساعد إلى خدمة الذكاء الاصطناعي الكاملة؛ في النسخة الكاملة يجيب هنا عن أسئلتك حول بياناتك. |
| `aiSmartLeave` | `POST /ai/smart-leave` | The assistant needs the live AI service to suggest the best leave dates here. | يحتاج المساعد إلى خدمة الذكاء الاصطناعي الكاملة لاقتراح أفضل تواريخ الإجازة هنا. |
| `aiDashboardSummary` | `POST /ai/dashboard-summary` | In the live product, the assistant writes this dashboard summary from your data. | في النسخة الكاملة، يكتب المساعد ملخص لوحة المعلومات هذا من بياناتك. |
| `aiConversation` | `GET /ai/conversations/:uid` | In the live product, this reopens a saved conversation with the assistant. | في النسخة الكاملة، يعيد هذا الخيار فتح محادثة محفوظة مع المساعد. |
| `aiConversationDelete` | `DELETE /ai/conversations/:uid` | In the live product, this removes a saved assistant conversation. | في النسخة الكاملة، يحذف هذا الخيار محادثة محفوظة مع المساعد. |

## Platform

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `platformAiKeySave` | `PUT /platform/ai/keys/:provider` | In the live product, this stores the provider key encrypted for the platform. | في النسخة الكاملة، يحفظ هذا الخيار مفتاح المزوّد مشفّرًا للمنصة. |
| `platformAiKeyDelete` | `DELETE /platform/ai/keys/:provider` | In the live product, this removes the stored provider key. | في النسخة الكاملة، يحذف هذا الخيار مفتاح المزوّد المحفوظ. |
| `platformAiTest` | `POST /platform/ai/test` | In the live product, this sends a test prompt to the chosen AI provider. | في النسخة الكاملة، يرسل هذا الخيار طلبًا تجريبيًا إلى مزوّد الذكاء الاصطناعي المختار. |
| `platformAiUsageExport` | `GET /platform/ai/usage/export` | In the live product, this exports AI usage as a spreadsheet. | في النسخة الكاملة، يصدّر هذا الخيار استخدام الذكاء الاصطناعي كجدول. |
| `platformReportScreenshot` | `GET /platform/reports/:id/screenshot` | In the live product, this attaches the screenshot a user sent with a problem report. | في النسخة الكاملة، يعرض هذا الخيار لقطة الشاشة التي أرسلها المستخدم مع بلاغ المشكلة. |
| `platformReportExport` | `GET /platform/reports/export` | In the live product, this exports every problem report as a spreadsheet. | في النسخة الكاملة، يصدّر هذا الخيار جميع بلاغات المشكلات كجدول. |
| `platformResetTwoFactor` | `POST /platform/security/reset-2fa` | In the live product, this resets two-step verification for a locked-out user. | في النسخة الكاملة، يعيد هذا الخيار ضبط التحقق بخطوتين لمستخدم عالق. |

## Face models

The demo build does not ship the recognition models (about 6.5 MB) and never
imports `@vladmandic/face-api`. `vite.config.js` points `@/lib/faceModels` at
`src/demo/faceModels.js`, which answers with the `faceModels` sentence, and
`scripts/sync-ui.mjs` deletes `public/models` after every copy so the next
`sync:ui` cannot bring the files back.

| Feature | Where | English | Arabic |
| --- | --- | --- | --- |
| `faceModels` | Enrolment and camera matching | Face enrolment needs the live service. In the full product your camera creates a private template here. | تسجيل الوجه يحتاج إلى الخدمة الكاملة؛ في النسخة الكاملة تنشئ الكاميرا قالبًا خاصًا هنا. |
