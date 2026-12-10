import EN from "./i18n/en/index.js";



export const normalizeLang = (lang) => (lang === "en" ? "en" : "ar");

const hasKey = (key) => Object.prototype.hasOwnProperty.call(EN, key);

export const translate = (lang, text, vars) => {
  const source = String(text ?? "");
  let out =
    normalizeLang(lang) === "en" && hasKey(source) ? EN[source] : source;
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      out = out.split(`{${key}}`).join(String(value));
    }
  }
  return out;
};

export const countText = (lang, n, one, many) =>
  translate(lang, n === 1 ? one : many, { n });

export const translateError = (lang, error) => {
  const text = String(error?.message || error || "");
  if (normalizeLang(lang) !== "en") return text;
  if (hasKey(text)) return EN[text];
  const web = text.match(/^متصفحك \(localStorage: (.+)\)$/);
  if (web) return `Your browser (localStorage: ${web[1]})`;
  const index = text.indexOf(": ");
  if (index > 0) {
    const head = text.slice(0, index);
    if (hasKey(head)) {
      const body = text.slice(index + 2);
      return `${EN[head]}: ${hasKey(body) ? EN[body] : body}`;
    }
  }
  return translate(lang, text);
};
