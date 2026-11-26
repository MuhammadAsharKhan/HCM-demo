// Money in the demo. Every amount is stored once, in the demo's base currency,
// and changing the company currency relabels it: no amount is ever converted.
// Files always use Western digits and the currency's own decimals, whatever
// language the screen is in.
export const DEMO_BASE_CURRENCY = "USD";

// The currency's own minor units are authoritative. Intl knows that KWD, BHD
// and OMR use three decimals and that JPY uses none, so no table has to be
// kept in step by hand.
const decimalsCache = new Map();
// Some ICU builds ship an incomplete minor-unit list and report zero digits for
// PKR. The real app stores rupees with two decimals, so keep that explicit.
const DIGIT_OVERRIDES = { PKR: 2 };

export const decimalsFor = (currency = DEMO_BASE_CURRENCY) => {
  const code = String(currency || DEMO_BASE_CURRENCY).toUpperCase();
  if (decimalsCache.has(code)) return decimalsCache.get(code);
  if (DIGIT_OVERRIDES[code] !== undefined) {
    decimalsCache.set(code, DIGIT_OVERRIDES[code]);
    return DIGIT_OVERRIDES[code];
  }
  let decimals = 2;
  try {
    decimals = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
    }).resolvedOptions().maximumFractionDigits;
  } catch {
    decimals = 2;
  }
  decimalsCache.set(code, decimals);
  return decimals;
};

// Kept as a named export for callers that want the table shape: it is built
// from the same Intl answer as decimalsFor.
export const CURRENCY_DECIMALS = new Proxy(
  {},
  {
    get: (_target, code) =>
      typeof code === "string" ? decimalsFor(code) : undefined,
  }
);

// Math.round on a scaled value drifts on values such as 1.005, so the epsilon
// absorbs the binary representation error before rounding.
export const roundMoney = (value, currency = DEMO_BASE_CURRENCY) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 0;
  const factor = 10 ** decimalsFor(currency);
  const scaled = amount * factor;
  const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON * 10);
  // Never hand a negative zero to a printed total or a CSV cell.
  return rounded === 0 ? 0 : rounded / factor;
};

// Files must never carry Arabic-Indic digits, so they always use "en-US".
export const moneyForFile = (
  value,
  currency = DEMO_BASE_CURRENCY,
  decimals = decimalsFor(currency)
) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(Number(value) || 0)
    .replace(/,/g, "");

// On screen and on paper amounts keep their thousands separators; files do not,
// so a spreadsheet reads a plain number.
export const moneyDisplay = (value, currency = DEMO_BASE_CURRENCY) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimalsFor(currency),
    maximumFractionDigits: decimalsFor(currency),
  }).format(Number(value) || 0);

export const amountWithCurrency = (value, currency = DEMO_BASE_CURRENCY) =>
  `${String(currency).toUpperCase()} ${moneyForFile(value, currency)}`;

// Sums are taken in whole minor units so a column of rounded lines always adds
// up to the printed total to the last decimal.
export const sumMoney = (values, currency = DEMO_BASE_CURRENCY) => {
  const factor = 10 ** decimalsFor(currency);
  const minor = values.reduce(
    (total, value) => total + Math.round(Number(value || 0) * factor),
    0
  );
  return minor / factor;
};
