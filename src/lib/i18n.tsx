import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'fa' | 'en';
export type L = { fa: string; en: string };

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export const faDigits = (s: string | number) => String(s).replace(/\d/g, (d) => FA_DIGITS[+d]);
/** Converts Persian / Arabic digits typed by the user into Latin digits */
export const toLatinDigits = (s: string) =>
  s
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

export interface LangApi {
  lang: Lang;
  isFa: boolean;
  dir: 'rtl' | 'ltr';
  setLang: (l: Lang) => void;
  /** inline translation: t('فارسی', 'English') */
  t: (fa: string, en: string) => string;
  /** translate a {fa, en} object */
  tl: (l: L) => string;
  num: (n: number, o?: Intl.NumberFormatOptions) => string;
  money: (n: number, fraction?: number) => string;
  digits: (s: string | number) => string;
  ago: (ts: number) => string;
}

const Ctx = createContext<LangApi | null>(null);

function readLang(): Lang {
  try {
    const v = localStorage.getItem('bombclub-lang');
    if (v === 'fa' || v === 'en') return v;
  } catch {
    /* storage not available */
  }
  return 'fa';
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(readLang);

  useEffect(() => {
    try {
      localStorage.setItem('bombclub-lang', lang);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  }, [lang]);

  const api = useMemo<LangApi>(() => {
    const isFa = lang === 'fa';
    const locale = isFa ? 'fa-IR' : 'en-US';
    const fmts = new Map<number, Intl.NumberFormat>();
    const digits = (s: string | number) => (isFa ? faDigits(s) : String(s));
    return {
      lang,
      isFa,
      dir: isFa ? 'rtl' : 'ltr',
      setLang,
      t: (fa, en) => (isFa ? fa : en),
      tl: (l) => l[lang],
      num: (n, o) => n.toLocaleString(locale, o),
      money: (n, fraction = 0) => {
        let f = fmts.get(fraction);
        if (!f) {
          f = new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: fraction,
            maximumFractionDigits: fraction,
          });
          fmts.set(fraction, f);
        }
        return f.format(n);
      },
      digits,
      ago: (ts) => {
        const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
        if (s < 60) return isFa ? 'همین الان' : 'just now';
        const m = Math.floor(s / 60);
        if (m < 60) return isFa ? `${digits(m)} دقیقه پیش` : `${m}m ago`;
        const h = Math.floor(m / 60);
        if (h < 24) return isFa ? `${digits(h)} ساعت پیش` : `${h}h ago`;
        const d = Math.floor(h / 24);
        return isFa ? `${digits(d)} روز پیش` : `${d}d ago`;
      },
    };
  }, [lang]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useLang() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useLang must be used inside <LangProvider>');
  return c;
}
