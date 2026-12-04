# What the demo says when a feature is only in the full product

The demo answers every request in the browser. A few features belong to the
full product, which has a server and providers: e-mail, file storage, PDF
rendering by the server, camera enrolment, AI and video rooms. Those routes
answer with HTTP 400 and the code `DEMO_UNSUPPORTED`, carrying **one short,
friendly sentence** in the language the page is using. Every sentence starts
with “This is the demo version.”, so it never reads like a crash or a
connection problem. The client shows that sentence as written (the demo wiring in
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

## One demo date, and demo-owned screens

`src/demo/clock.js` answers one question for every screen: which day is it in
the demo? The answer is the newest seeded day that is a normal working day for
the selected region — Monday to Friday in both regions, skipping the seeded
public holidays. `demoToday()` has no arguments and no time of day, so the admin
dashboard, the attendance board, the employee dashboard, the check-in panel,
the attendance month view, leave balances, payroll due dates, the roster and
the by-site card all describe the same date. The seed's attendance never holds a
"present" row on a weekend or holiday.

Five screens are the demo's own, routed by `scripts/wiring.mjs` because MAIN did
not have them at the recorded commit: **Sites** (`/sites`), **Expiring soon**
(`/documents/expiring`), **Roster** (`/roster`), **Onboarding**
(`/onboarding`) and **Monthly reports** (`/monthly-reports`, printable). They
read the demo endpoints in `src/demo/mockApi.js` and their strings live in both
locale files. Their WhatsApp buttons never open WhatsApp and never build a
`wa.me` link: a wiring patch swaps the live footer for
`src/demo/components/DemoShareFooter.jsx`, which shows the exact prepared
message, a Copy button and the note “Demo only. In the live system this opens
WhatsApp.” Nothing is sent anywhere, and the message never carries a salary,
payslip line, leave reason, document number or password.

## Currency

The West company starts in **USD**; the Gulf facilities company starts in
**AED**, its own currency. The region chooses the company, people, weekend,
currency and sample data. Money can be changed in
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
“Reset demo data” returns to the region's own currency (AED in the Gulf, USD in
the West), and an explicit settings save persists the
chosen currency under the `demo:` keys. The Demo tools menu shows the current
currency and, for an admin, a link to the settings screen.

The shared formatter takes each currency's decimals from `Intl` (two by
default, three for KWD, BHD and OMR). In Arabic the amount and its ISO code are
one isolated, no-break run, so RTL cannot separate them.

The source of truth for both languages is `src/demo/unavailable.js`; this page
mirrors it. The table lists the feature sentence that follows the demo lead-in,
and each one says what the full product does in that spot.

## Account and sign-in

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `changePassword` | `POST /auth/change-password` | In the full product, you would set a new password here. | في النسخة الكاملة، يمكنك تعيين كلمة مرور جديدة هنا. |
| `forgotPassword` | `POST /auth/forgot-password` | In the full product, this e-mails you a link to reset your password. | في النسخة الكاملة، نرسل إلى بريدك رابطًا لإعادة تعيين كلمة المرور. |
| `resetPassword` | `POST /auth/reset-password` | In the full product, this link sets a new password from your e-mail. | في النسخة الكاملة، يفتح هذا الرابط صفحة لتعيين كلمة مرور جديدة من بريدك. |
| `twoFactorSetup` | `POST /auth/2fa/setup` | In the full product, this connects an authenticator app to your account. | في النسخة الكاملة، يربط هذا الخيار تطبيق مصادقة بحسابك. |
| `twoFactorEnable` | `POST /auth/2fa/enable` | In the full product, this turns on two-step verification with your app code. | في النسخة الكاملة، يفعّل هذا الخيار التحقق بخطوتين برمز تطبيقك. |
| `twoFactorDisable` | `POST /auth/2fa/disable` | In the full product, this turns off two-step verification after your code. | في النسخة الكاملة، يوقف هذا الخيار التحقق بخطوتين بعد إدخال رمزك. |
| `twoFactorVerify` | `POST /auth/2fa/verify` | In the full product, your authenticator code is checked here at sign-in. | في النسخة الكاملة، نتحقق من رمز تطبيق المصادقة عند تسجيل الدخول. |
| `verifyOtp` | `POST /auth/verify-otp` | In the full product, the six-digit code from your e-mail is checked here. | في النسخة الكاملة، نتحقق هنا من الرمز المكوّن من ستة أرقام الذي يصلك بالبريد. |
| `invitationView` | `GET /auth/invitation/:token` | In the full product, this opens the invitation sent to your e-mail. | في النسخة الكاملة، يفتح هذا الرابط الدعوة المرسلة إلى بريدك. |
| `invitationAccept` | `POST /auth/invitation/accept` | In the full product, this creates your account from the invitation. | في النسخة الكاملة، ينشئ هذا الخيار حسابك من الدعوة. |
| `companySetup` | `POST /setup` | In the full product, this first-run wizard creates your company workspace. | في النسخة الكاملة، ينشئ معالج الإعداد الأول مساحة عمل شركتك. |

## People and organisation

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `employeeExportLink` | `POST /employees/export-link` | In the full product, this creates a private download link for the employee list. | في النسخة الكاملة، ينشئ هذا الخيار رابط تنزيل خاصًا بقائمة الموظفين. |
| `holidayTemplate` | `GET /holidays/calendars/:id/template` | In the full product, this downloads the spreadsheet for importing holidays. | في النسخة الكاملة، ينزّل هذا الخيار جدولًا لاستيراد العطلات. |
| `holidayImport` | `POST /holidays/calendars/:id/import` | In the full product, this uploads your holiday spreadsheet into the calendar. | في النسخة الكاملة، يرفع هذا الخيار جدول العطلات إلى التقويم. |
| `faceEnrol` | `POST /attendance/face/enroll` | In the full product, your camera creates a private face template here. | في النسخة الكاملة، تنشئ الكاميرا قالبًا خاصًا للوجه هنا. |
| `faceRemove` | `DELETE /attendance/face/enroll`, `DELETE /attendance/face/:employeeId/enroll` | In the full product, this deletes the stored face template for good. | في النسخة الكاملة، يحذف هذا الخيار قالب الوجه المحفوظ نهائيًا. |

## Attendance and leave

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `leaveAttachment` | `GET /leave/requests/:id/attachment` | In the full product, this downloads the file attached to the leave request. | في النسخة الكاملة، ينزّل هذا الخيار الملف المرفق بطلب الإجازة. |
| `leaveRollover` | `POST /leave/rollover/run` | In the full product, this carries unused leave into the next year. | في النسخة الكاملة، ينقل هذا الخيار الإجازات غير المستخدمة إلى العام التالي. |

## Payroll

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `payrollRegisterPdf` | `GET /payroll/runs/:id/register.pdf` | In the full product, this builds the signed payroll register as a PDF. | في النسخة الكاملة، ينشئ هذا الخيار كشف الرواتب الموقّع بصيغة PDF. |
| `payslipDownloadLink` | `POST /payroll/payslips/:id/download-link` | In the full product, this creates a secure one-time link to the payslip. | في النسخة الكاملة، ينشئ هذا الخيار رابطًا آمنًا لمرة واحدة لقسيمة الراتب. |
| `payrollPreview` | `GET /payroll/preview` | In the full product, this dry-runs payroll before you approve it. | في النسخة الكاملة، يحسب هذا الخيار الرواتب تجريبيًا قبل اعتمادها. |
| `payrollRulesImport` | `POST /payroll/rules/import` | In the full product, this imports your payroll rules from a spreadsheet. | في النسخة الكاملة، يستورد هذا الخيار قواعد الرواتب من جدول. |

## Users and privacy

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `userPasswordReset` | `POST /users/:id/reset-password` | In the full product, this sends the user a temporary password by e-mail. | في النسخة الكاملة، يرسل هذا الخيار إلى المستخدم كلمة مرور مؤقتة بالبريد. |
| `myDataExport` | `GET /me/data-export` | In the full product, this packages everything stored about you for download. | في النسخة الكاملة، يجمع هذا الخيار كل بياناتك المحفوظة في ملف للتنزيل. |
| `employeeDataExport` | `GET /employee-privacy/:id/data-export` | In the full product, this exports one employee's data for a privacy request. | في النسخة الكاملة، يصدّر هذا الخيار بيانات موظف واحد لطلب خصوصية. |
| `employeeDataExportPdf` | `GET /employee-privacy/:id/data-export/pdf` | In the full product, this prints the same privacy export as a PDF. | في النسخة الكاملة، يطبع هذا الخيار تصدير الخصوصية نفسه بصيغة PDF. |
| `retentionRun` | `POST /retention/run` | In the full product, this deletes records older than your retention policy. | في النسخة الكاملة، يحذف هذا الخيار السجلات الأقدم من سياسة الاحتفاظ. |

## Meetings

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `meetingJoin` | `POST /meetings/:id/join` | In the full product, this opens the video room for the meeting. | في النسخة الكاملة، يفتح هذا الخيار غرفة الفيديو للاجتماع. |
| `meetingLeave` | `POST /meetings/:id/leave` | In the full product, this leaves the call and saves the meeting notes. | في النسخة الكاملة، ينهي هذا الخيار المكالمة ويحفظ ملاحظات الاجتماع. |
| `meetingCalendar` | `GET /meetings/:id/calendar.ics` | In the full product, this downloads the meeting as a calendar file. | في النسخة الكاملة، ينزّل هذا الخيار الاجتماع كملف تقويم. |

## Assistant

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `aiChat` | `POST /ai/chat` | In the full product, the assistant answers questions about your data here. | في النسخة الكاملة، يجيب المساعد هنا عن أسئلتك حول بياناتك. |
| `aiSmartLeave` | `POST /ai/smart-leave` | In the full product, the assistant suggests the best leave dates here. | في النسخة الكاملة، يقترح المساعد أفضل تواريخ الإجازة هنا. |
| `aiDashboardSummary` | `POST /ai/dashboard-summary` | In the full product, the assistant writes this dashboard summary from your data. | في النسخة الكاملة، يكتب المساعد ملخص لوحة المعلومات هذا من بياناتك. |
| `aiConversation` | `GET /ai/conversations/:uid` | In the full product, this reopens a saved conversation with the assistant. | في النسخة الكاملة، يعيد هذا الخيار فتح محادثة محفوظة مع المساعد. |
| `aiConversationDelete` | `DELETE /ai/conversations/:uid` | In the full product, this removes a saved assistant conversation. | في النسخة الكاملة، يحذف هذا الخيار محادثة محفوظة مع المساعد. |

## Platform

| Feature | Route | English | Arabic |
| --- | --- | --- | --- |
| `platformAiKeySave` | `PUT /platform/ai/keys/:provider` | In the full product, this stores the provider key encrypted for the platform. | في النسخة الكاملة، يحفظ هذا الخيار مفتاح المزوّد مشفّرًا للمنصة. |
| `platformAiKeyDelete` | `DELETE /platform/ai/keys/:provider` | In the full product, this removes the stored provider key. | في النسخة الكاملة، يحذف هذا الخيار مفتاح المزوّد المحفوظ. |
| `platformAiTest` | `POST /platform/ai/test` | In the full product, this sends a test prompt to the chosen AI provider. | في النسخة الكاملة، يرسل هذا الخيار طلبًا تجريبيًا إلى مزوّد الذكاء الاصطناعي المختار. |
| `platformAiUsageExport` | `GET /platform/ai/usage/export` | In the full product, this exports AI usage as a spreadsheet. | في النسخة الكاملة، يصدّر هذا الخيار استخدام الذكاء الاصطناعي كجدول. |
| `platformReportScreenshot` | `GET /platform/reports/:id/screenshot` | In the full product, this attaches the screenshot a user sent with a problem report. | في النسخة الكاملة، يعرض هذا الخيار لقطة الشاشة التي أرسلها المستخدم مع بلاغ المشكلة. |
| `platformReportExport` | `GET /platform/reports/export` | In the full product, this exports every problem report as a spreadsheet. | في النسخة الكاملة، يصدّر هذا الخيار جميع بلاغات المشكلات كجدول. |
| `platformResetTwoFactor` | `POST /platform/security/reset-2fa` | In the full product, this resets two-step verification for a locked-out user. | في النسخة الكاملة، يعيد هذا الخيار ضبط التحقق بخطوتين لمستخدم عالق. |

## Face models

The demo build does not ship the recognition models (about 6.5 MB) and never
imports `@vladmandic/face-api`. `vite.config.js` points `@/lib/faceModels` at
`src/demo/faceModels.js`, which answers with the `faceModels` sentence. The
sentence matches the full product's face enrolment, so it never mentions a
missing model or a failed download; `scripts/sync-ui.mjs` deletes
`public/models` after every copy so the next `sync:ui` cannot bring the files
back.

| Feature | Where | English | Arabic |
| --- | --- | --- | --- |
| `faceModels` | Enrolment and camera matching | In the full product, face enrolment creates a private template from your camera. | في النسخة الكاملة، ينشئ تسجيل الوجه قالبًا خاصًا من كاميرتك. |
