// A wa.me link only. The app never sends a message: the sender presses send in
// WhatsApp, and the text carries no salary, payslip line, leave reason, document
// number or password.
const MIN_DIGITS = 7;
const MAX_DIGITS = 15;

const digitsOf = (phone) => String(phone ?? "").replace(/\D/g, "");

export const buildWhatsAppLink = (phone, text) => {
  const digits = digitsOf(phone);
  if (digits.length < MIN_DIGITS || digits.length > MAX_DIGITS) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(String(text ?? ""))}`;
};

// Who may send each kind of notification. The server decides the underlying
// action; this only hides a button a role could not act on anyway.
const SHARE_ROLES = {
  leaveDecision: ["admin", "hr"],
  payslipReady: ["admin", "hr"],
  documentExpiry: ["admin", "hr"],
  invitation: ["admin"],
};

export const canShare = (kind, role) =>
  (SHARE_ROLES[kind] ?? []).includes(role);

// Each template reads only the values it names, so a caller that passes the
// whole row cannot leak a field into the message.
const MESSAGES = {
  en: {
    leaveDecision: ({ dates, status }) =>
      `Your leave request for ${dates} was ${
        status === "rejected" ? "rejected" : "approved"
      }.`,
    payslipReady: ({ month }) =>
      `Your payslip for ${month} is ready in People Workspace.`,
    documentExpiry: ({ label, date }) =>
      `Reminder: your ${label} expires on ${date}.`,
    invitation: ({ url }) =>
      `Your People Workspace account is ready. Sign in here: ${url}`,
  },
  ar: {
    leaveDecision: ({ dates, status }) =>
      status === "rejected"
        ? `تم رفض طلب إجازتك للفترة ${dates}.`
        : `تمت الموافقة على طلب إجازتك للفترة ${dates}.`,
    payslipReady: ({ month }) =>
      `كشف راتبك لشهر ${month} جاهز في People Workspace.`,
    documentExpiry: ({ label, date }) =>
      `تذكير: تنتهي صلاحية ${label} في ${date}.`,
    invitation: ({ url }) =>
      `حسابك في People Workspace جاهز. سجّل الدخول من هنا: ${url}`,
  },
};

export const buildShareMessage = (kind, language, values = {}) => {
  const catalog = language === "ar" ? MESSAGES.ar : MESSAGES.en;
  const build = catalog[kind];
  return build ? build(values) : "";
};

