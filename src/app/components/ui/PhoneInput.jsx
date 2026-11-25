import { useEffect, useId, useMemo, useState } from "react";
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js";
import { fieldDescriptionId } from "./Field";
import { tr, getActiveLanguage } from "@/i18n/translate";

const countryName = (code) => {
  try {
    const locale = getActiveLanguage() === "ar" ? "ar-AE" : "en";
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
};

const useCountryChoices = () => {
  const language = getActiveLanguage();
  return useMemo(
    () =>
      getCountries()
        .map((code) => ({
          code,
          name: `${countryName(code)} (+${getCountryCallingCode(code)})`,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, language === "ar" ? "ar-AE" : "en")),
    [language]
  );
};

const guessCountry = (value, fallback) =>
  parsePhoneNumberFromString(value || "")?.country || fallback || "PK";

const normalize = (value, country) => {
  const parsed = parsePhoneNumberFromString(value, country);
  return parsed?.isValid() ? parsed.number : value;
};

export default function PhoneInput({
  label = "Phone",
  value = "",
  onChange,
  defaultCountry = "PK",
  error,
  hint,
  required,
}) {
  const id = useId();
  const countries = useCountryChoices();
  const [country, setCountry] = useState(() => guessCountry(value, defaultCountry));
  const [text, setText] = useState(value || "");

  useEffect(() => {
    setText(value || "");
    if (value) setCountry((current) => guessCountry(value, current));
  }, [value]);

  const emit = (next) => {
    setText(next);
    onChange?.({ target: { value: next } });
  };

  const commit = () => {
    const next = normalize(text, country);
    if (next !== text) emit(next);
  };

  return (
    <div>
      {label ? (
        <label htmlFor={id} className="block font-display text-sm font-semibold text-text">
          {label}
          {required ? <span className="ms-0.5 text-danger">*</span> : null}
        </label>
      ) : null}
      <div className={`mt-1.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-2 ${error ? "text-danger" : ""}`}>
        <select
          aria-label={tr("Phone country")}
          value={country}
          onChange={(event) => {
            const nextCountry = event.target.value;
            setCountry(nextCountry);
            const parsed = parsePhoneNumberFromString(text, nextCountry);
            if (parsed?.isValid()) emit(parsed.number);
          }}
          className="h-12 min-w-0 rounded-control border border-line-strong bg-surface px-2 text-[16px] text-text focus:border-primary sm:h-10 lg:text-sm"
        >
          {countries.map((choice) => (
            <option key={choice.code} value={choice.code}>
              {choice.name}
            </option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={text}
          onChange={(event) => emit(event.target.value)}
          onBlur={commit}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescriptionId(id, error, hint)}
          dir="auto"
          placeholder="+92 300 1234567"
          className={`h-12 min-w-0 rounded-control border bg-surface px-3 text-[16px] text-text placeholder:text-muted focus:border-primary sm:h-10 ${
            error ? "border-danger bg-danger-soft/50" : "border-line-strong"
          }`}
        />
      </div>
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
