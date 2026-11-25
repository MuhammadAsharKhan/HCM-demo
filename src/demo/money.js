// Money in the demo. Every amount is stored in the currency's own decimals, and
// every file the demo produces uses Western digits with a fixed number of
// decimals, whatever language the screen is in.
export const CURRENCY_DECIMALS = {
  AED: 2,
  SAR: 2,
  KWD: 3,
  GBP: 2,
  USD: 2,
};

export const decimalsFor = (currency) =>
  CURRENCY_DECIMALS[String(currency || "").toUpperCase()] ?? 2;

// Math.round on a scaled value drifts on values such as 1.005, so the epsilon
// absorbs the binary representation error before rounding.
export const roundMoney = (value, currency = "GBP") => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 0;
  const factor = 10 ** decimalsFor(currency);
  const scaled = amount * factor;
  const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON * 10);
  return rounded / factor;
};

// Files must never carry Arabic-Indic digits, so they always use "en-US".
export const moneyForFile = (value, currency = "GBP", decimals = decimalsFor(currency)) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(Number(value) || 0)
    .replace(/,/g, "");

// On screen and on paper amounts keep their thousands separators; files do not,
// so a spreadsheet reads a plain number.
export const moneyDisplay = (value, currency = "GBP") =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimalsFor(currency),
    maximumFractionDigits: decimalsFor(currency),
  }).format(Number(value) || 0);

export const amountWithCurrency = (value, currency = "GBP") =>
  `${String(currency).toUpperCase()} ${moneyForFile(value, currency)}`;

// Sums are taken in whole minor units so a column of rounded lines always adds
// up to the printed total to the last decimal.
export const sumMoney = (values, currency = "GBP") => {
  const factor = 10 ** decimalsFor(currency);
  const minor = values.reduce(
    (total, value) => total + Math.round(Number(value || 0) * factor),
    0
  );
  return minor / factor;
};
