const COUNTRY_CODES =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " "
  );

// The product ships English and Arabic only, so the company's language list is
// limited to their regional formatting variants. A browser in any other
// language is ignored instead of adding an option the UI cannot render.
const LOCALE_VALUES = ["en-US", "en-GB", "en-PK", "en-AE", "ar-AE", "ar-SA"];

const SUPPORTED_LOCALE = /^(en|ar)(-|$)/i;

import { getActiveLanguage } from "../i18n/translate.js";

const uiLocale = (locale) =>
  getActiveLanguage() === "ar" ? "ar-AE" : locale || "en";

const displayNames = (locale, type) => {
  try {
    return new Intl.DisplayNames([locale || "en"], { type });
  } catch {
    return null;
  }
};

const languageLabel = (value) => {
  const names = displayNames(value, "language");
  if (!names) return value;
  try {
    return names.of(value) || value;
  } catch {
    return value;
  }
};

export const countryOptions = (locale) => {
  const active = uiLocale(locale);
  const names = displayNames(active, "region");
  return COUNTRY_CODES.map((code) => ({
    value: code,
    label: names ? names.of(code) || code : code,
  })).sort((a, b) => a.label.localeCompare(b.label, active));
};

export const localeOptions = () => {
  const browser = typeof navigator !== "undefined" ? navigator.language : "";
  const values = [
    ...new Set(
      [browser, ...LOCALE_VALUES].filter(
        (value) => value && SUPPORTED_LOCALE.test(value)
      )
    ),
  ];
  const names = displayNames(uiLocale(), "language");
  return values.map((value) => ({
    value,
    label: `${names ? names.of(value) || value : value} (${value})`,
  }));
};

export const currencyOptions = () => {
  try {
    return Intl.supportedValuesOf("currency").map((value) => ({
      value,
      label: value,
    }));
  } catch {
    return [];
  }
};

export const timezoneOptions = () => {
  try {
    // The IANA identifier is a machine value with no translation; showing it
    // verbatim keeps it unambiguous ("Africa/Addis_Ababa", not "Addis Ababa").
    return Intl.supportedValuesOf("timeZone").map((value) => ({
      value,
      label: value,
    }));
  } catch {
    return [];
  }
};

export const WEEK_START_OPTIONS = [
  { value: 1, label: "Monday" },
  { value: 0, label: "Sunday" },
  { value: 6, label: "Saturday" },
];

export const fiscalMonthOptions = () => {
  const locale = uiLocale();
  return Array.from({ length: 12 }, (_, index) => ({
    value: index + 1,
    label: new Intl.DateTimeFormat(locale, { month: "long" }).format(
      new Date(2026, index, 1)
    ),
  }));
};