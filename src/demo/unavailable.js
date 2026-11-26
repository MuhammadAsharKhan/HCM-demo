// The demo's "not available here" messages.
//
// Every feature that needs a real backend answers with one short sentence that
// says what the live product would do there, in the language the page is using.
// The client shows this text as-is (see the DEMO_UNSUPPORTED branch in
// lib/errors.js, applied by scripts/wiring.mjs), so nothing reads like a crash.
import { getActiveLanguage } from "../app/i18n/translate.js";

export const UNAVAILABLE = {
  // -- account and sign-in
  changePassword: {
    en: "In the live product, you would set a new password here.",
    ar: "في النسخة الكاملة، يمكنك تعيين كلمة مرور جديدة هنا.",
  },
  forgotPassword: {
    en: "In the live product, this e-mails you a link to reset your password.",
    ar: "في النسخة الكاملة، نرسل إلى بريدك رابطًا لإعادة تعيين كلمة المرور.",
  },
  resetPassword: {
    en: "In the live product, this link sets a new password from your e-mail.",
    ar: "في النسخة الكاملة، يفتح هذا الرابط صفحة لتعيين كلمة مرور جديدة من بريدك.",
  },
  twoFactorSetup: {
    en: "In the live product, this connects an authenticator app to your account.",
    ar: "في النسخة الكاملة، يربط هذا الخيار تطبيق مصادقة بحسابك.",
  },
  twoFactorEnable: {
    en: "In the live product, this turns on two-step verification with your app code.",
    ar: "في النسخة الكاملة، يفعّل هذا الخيار التحقق بخطوتين برمز تطبيقك.",
  },
  twoFactorDisable: {
    en: "In the live product, this turns off two-step verification after your code.",
    ar: "في النسخة الكاملة، يوقف هذا الخيار التحقق بخطوتين بعد إدخال رمزك.",
  },
  twoFactorVerify: {
    en: "In the live product, your authenticator code is checked here at sign-in.",
    ar: "في النسخة الكاملة، نتحقق من رمز تطبيق المصادقة عند تسجيل الدخول.",
  },
  verifyOtp: {
    en: "In the live product, the six-digit code from your e-mail is checked here.",
    ar: "في النسخة الكاملة، نتحقق هنا من الرمز المكوّن من ستة أرقام الذي يصلك بالبريد.",
  },
  invitationView: {
    en: "In the live product, this opens the invitation sent to your e-mail.",
    ar: "في النسخة الكاملة، يفتح هذا الرابط الدعوة المرسلة إلى بريدك.",
  },
  invitationAccept: {
    en: "In the live product, this creates your account from the invitation.",
    ar: "في النسخة الكاملة، ينشئ هذا الخيار حسابك من الدعوة.",
  },
  companySetup: {
    en: "In the live product, this first-run wizard creates your company workspace.",
    ar: "في النسخة الكاملة، ينشئ معالج الإعداد الأول مساحة عمل شركتك.",
  },

  // -- people and organisation
  employeeExportLink: {
    en: "In the live product, this creates a private download link for the employee list.",
    ar: "في النسخة الكاملة، ينشئ هذا الخيار رابط تنزيل خاصًا بقائمة الموظفين.",
  },
  holidayTemplate: {
    en: "In the live product, this downloads the spreadsheet for importing holidays.",
    ar: "في النسخة الكاملة، ينزّل هذا الخيار جدولًا لاستيراد العطلات.",
  },
  holidayImport: {
    en: "In the live product, this uploads your holiday spreadsheet into the calendar.",
    ar: "في النسخة الكاملة، يرفع هذا الخيار جدول العطلات إلى التقويم.",
  },
  faceEnrol: {
    en: "Face enrolment needs the live service; in the full product your camera creates a private template here.",
    ar: "تسجيل الوجه يحتاج إلى الخدمة الكاملة؛ في النسخة الكاملة تنشئ الكاميرا قالبًا خاصًا هنا.",
  },
  faceRemove: {
    en: "In the live product, this deletes the stored face template for good.",
    ar: "في النسخة الكاملة، يحذف هذا الخيار قالب الوجه المحفوظ نهائيًا.",
  },

  // -- attendance and leave
  leaveAttachment: {
    en: "In the live product, this downloads the file attached to the leave request.",
    ar: "في النسخة الكاملة، ينزّل هذا الخيار الملف المرفق بطلب الإجازة.",
  },
  leaveRollover: {
    en: "In the live product, this carries unused leave into the next year.",
    ar: "في النسخة الكاملة، ينقل هذا الخيار الإجازات غير المستخدمة إلى العام التالي.",
  },

  // -- payroll
  payrollRegisterPdf: {
    en: "In the live product, this builds the signed payroll register as a PDF.",
    ar: "في النسخة الكاملة، ينشئ هذا الخيار كشف الرواتب الموقّع بصيغة PDF.",
  },
  payslipDownloadLink: {
    en: "In the live product, this creates a secure one-time link to the payslip.",
    ar: "في النسخة الكاملة، ينشئ هذا الخيار رابطًا آمنًا لمرة واحدة لقسيمة الراتب.",
  },
  payrollPreview: {
    en: "In the live product, this dry-runs payroll before you approve it.",
    ar: "في النسخة الكاملة، يحسب هذا الخيار الرواتب تجريبيًا قبل اعتمادها.",
  },
  payrollRulesImport: {
    en: "In the live product, this imports your payroll rules from a spreadsheet.",
    ar: "في النسخة الكاملة، يستورد هذا الخيار قواعد الرواتب من جدول.",
  },

  // -- users and privacy
  userPasswordReset: {
    en: "In the live product, this sends the user a temporary password by e-mail.",
    ar: "في النسخة الكاملة، يرسل هذا الخيار إلى المستخدم كلمة مرور مؤقتة بالبريد.",
  },
  myDataExport: {
    en: "In the live product, this packages everything stored about you for download.",
    ar: "في النسخة الكاملة، يجمع هذا الخيار كل بياناتك المحفوظة في ملف للتنزيل.",
  },
  employeeDataExport: {
    en: "In the live product, this exports one employee's data for a privacy request.",
    ar: "في النسخة الكاملة، يصدّر هذا الخيار بيانات موظف واحد لطلب خصوصية.",
  },
  employeeDataExportPdf: {
    en: "In the live product, this prints the same privacy export as a PDF.",
    ar: "في النسخة الكاملة، يطبع هذا الخيار تصدير الخصوصية نفسه بصيغة PDF.",
  },
  retentionRun: {
    en: "In the live product, this deletes records older than your retention policy.",
    ar: "في النسخة الكاملة، يحذف هذا الخيار السجلات الأقدم من سياسة الاحتفاظ.",
  },

  // -- meetings
  meetingJoin: {
    en: "In the live product, this opens the video room for the meeting.",
    ar: "في النسخة الكاملة، يفتح هذا الخيار غرفة الفيديو للاجتماع.",
  },
  meetingLeave: {
    en: "In the live product, this leaves the call and saves the meeting notes.",
    ar: "في النسخة الكاملة، ينهي هذا الخيار المكالمة ويحفظ ملاحظات الاجتماع.",
  },
  meetingCalendar: {
    en: "In the live product, this downloads the meeting as a calendar file.",
    ar: "في النسخة الكاملة، ينزّل هذا الخيار الاجتماع كملف تقويم.",
  },

  // -- assistant
  aiChat: {
    en: "The assistant needs the live AI service; the full product answers questions about your data here.",
    ar: "يحتاج المساعد إلى خدمة الذكاء الاصطناعي الكاملة؛ في النسخة الكاملة يجيب هنا عن أسئلتك حول بياناتك.",
  },
  aiSmartLeave: {
    en: "The assistant needs the live AI service to suggest the best leave dates here.",
    ar: "يحتاج المساعد إلى خدمة الذكاء الاصطناعي الكاملة لاقتراح أفضل تواريخ الإجازة هنا.",
  },
  aiDashboardSummary: {
    en: "In the live product, the assistant writes this dashboard summary from your data.",
    ar: "في النسخة الكاملة، يكتب المساعد ملخص لوحة المعلومات هذا من بياناتك.",
  },
  aiConversation: {
    en: "In the live product, this reopens a saved conversation with the assistant.",
    ar: "في النسخة الكاملة، يعيد هذا الخيار فتح محادثة محفوظة مع المساعد.",
  },
  aiConversationDelete: {
    en: "In the live product, this removes a saved assistant conversation.",
    ar: "في النسخة الكاملة، يحذف هذا الخيار محادثة محفوظة مع المساعد.",
  },

  // -- platform
  platformAiKeySave: {
    en: "In the live product, this stores the provider key encrypted for the platform.",
    ar: "في النسخة الكاملة، يحفظ هذا الخيار مفتاح المزوّد مشفّرًا للمنصة.",
  },
  platformAiKeyDelete: {
    en: "In the live product, this removes the stored provider key.",
    ar: "في النسخة الكاملة، يحذف هذا الخيار مفتاح المزوّد المحفوظ.",
  },
  platformAiTest: {
    en: "In the live product, this sends a test prompt to the chosen AI provider.",
    ar: "في النسخة الكاملة، يرسل هذا الخيار طلبًا تجريبيًا إلى مزوّد الذكاء الاصطناعي المختار.",
  },
  platformAiUsageExport: {
    en: "In the live product, this exports AI usage as a spreadsheet.",
    ar: "في النسخة الكاملة، يصدّر هذا الخيار استخدام الذكاء الاصطناعي كجدول.",
  },
  platformReportScreenshot: {
    en: "In the live product, this attaches the screenshot a user sent with a problem report.",
    ar: "في النسخة الكاملة، يعرض هذا الخيار لقطة الشاشة التي أرسلها المستخدم مع بلاغ المشكلة.",
  },
  platformReportExport: {
    en: "In the live product, this exports every problem report as a spreadsheet.",
    ar: "في النسخة الكاملة، يصدّر هذا الخيار جميع بلاغات المشكلات كجدول.",
  },
  platformResetTwoFactor: {
    en: "In the live product, this resets two-step verification for a locked-out user.",
    ar: "في النسخة الكاملة، يعيد هذا الخيار ضبط التحقق بخطوتين لمستخدم عالق.",
  },

  // -- the demo's network guard (not an HTTP route)
  externalRequest: {
    en: "This part of the demo does not call another website.",
    ar: "هذا الجزء من النسخة التجريبية لا يتصل بموقع آخر.",
  },

  // -- face models (the demo's stub, not an HTTP route)
  faceModels: {
    en: "Face enrolment needs the live service. In the full product your camera creates a private template here.",
    ar: "تسجيل الوجه يحتاج إلى الخدمة الكاملة؛ في النسخة الكاملة تنشئ الكاميرا قالبًا خاصًا هنا.",
  },
};

const FALLBACK = {
  en: "In the live product, this feature is available here.",
  ar: "في النسخة الكاملة، تتوفّر هذه الميزة هنا.",
};

export const unavailableMessage = (feature) => {
  const entry = UNAVAILABLE[feature] ?? FALLBACK;
  return getActiveLanguage() === "ar" ? entry.ar : entry.en;
};

// The same shape an axios failure has, so getErrorMessage can localize it
// exactly like an answer from the mock API.
export const demoUnsupportedError = (feature) => {
  const message = unavailableMessage(feature);
  return Object.assign(new Error(message), {
    response: {
      status: 400,
      data: {
        success: false,
        code: "DEMO_UNSUPPORTED",
        feature,
        message,
      },
    },
  });
};
