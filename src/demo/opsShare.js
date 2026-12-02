// A WhatsApp button only builds a link: the demo never calls WhatsApp's API,
// sends a message or stores a phone number.
export const whatsAppLinkFor = (text) =>
  `https://wa.me/?text=${encodeURIComponent(String(text ?? ""))}`;

// The line a shared document or roster message carries.
export const documentShareText = ({ employeeName, label, expiresAt }) =>
  [employeeName, label, expiresAt].filter(Boolean).join(" · ");
