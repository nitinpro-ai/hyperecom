"use client";

import { useState } from "react";
import { STRINGS, DEFAULT_LANG, type Lang } from "./strings";

const REGISTER_URL = "/seller/register";

export default function SellLandingPage() {
  const [lang, setLang] = useState<Lang>(DEFAULT_LANG);
  const t = STRINGS[lang];

  return (
    <main lang={lang === "hi" ? "hi" : "en"} className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* ---------- Top bar ---------- */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#072227]/95 backdrop-blur supports-[backdrop-filter]:bg-[#072227]/80">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3" aria-label="Primary">
          <a href="/seller/sell" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-base font-black text-slate-950 shadow-lg">A</span>
            <span className="flex flex-col leading-none">
              <span className="text-[15px] font-extrabold tracking-tight text-white">ApnaCee</span>
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-200/80">{t.nav.brandTag}</span>
            </span>
          </a>

          <div className="flex items-center gap-2 sm:gap-3">
            <LangToggle lang={lang} setLang={setLang} label={t.langToggle.label} en={t.langToggle.en} hi={t.langToggle.hi} />
            <a href="/seller/login" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-white/85 transition hover:text-white sm:inline-block">
              {t.nav.signIn}
            </a>
            <a
              href={REGISTER_URL}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-bold text-white shadow-lg shadow-amber-900/20 transition hover:bg-[var(--accent-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              {t.nav.cta}
            </a>
          </div>
        </nav>
      </header>

      {/* ---------- Hero ---------- */}
      <section className="hero-sidebar relative overflow-hidden text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-teal-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {t.hero.eyebrow}
            </span>
            <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              {t.hero.title}
              <span className="block bg-gradient-to-r from-amber-300 to-orange-400 bg-clip-text text-transparent">
                {t.hero.titleAccent}
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-teal-50/85 sm:text-lg">{t.hero.subtitle}</p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={REGISTER_URL}
                className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-7 py-4 text-base font-extrabold text-white shadow-xl shadow-amber-900/30 transition hover:bg-[var(--accent-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
                data-testid="hero-cta"
              >
                {t.hero.cta}
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </a>
              <span className="text-sm text-teal-100/70">{t.hero.ctaSub}</span>
            </div>

            <p className="mt-6 flex items-center gap-2 text-sm text-teal-100/70">
              <span aria-hidden>⭐⭐⭐⭐⭐</span> {t.hero.trustline}
            </p>
          </div>

          {/* Shop-page preview card */}
          <div className="relative mx-auto w-full max-w-sm">
            <div className="rotate-1 rounded-3xl border border-white/15 bg-white/8 p-4 shadow-2xl backdrop-blur">
              <div className="rounded-2xl bg-white p-4 text-slate-900">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 text-sm font-black text-white">B</span>
                  <div className="leading-tight">
                    <div className="text-sm font-bold">Bagga Store</div>
                    <div className="text-[11px] text-teal-700">bagga-store.rudicooli.com</div>
                  </div>
                  <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">● Live</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {["🥫", "🍬", "📱", "👗", "🏠", "🧴"].map((e, i) => (
                    <div key={i} className="grid aspect-square place-items-center rounded-lg bg-slate-50 text-xl">{e}</div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between rounded-lg bg-[var(--brand-tint)] px-3 py-2">
                  <span className="text-xs font-semibold text-teal-800">📍 Near you</span>
                  <span className="text-xs font-bold text-teal-900">Open now</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Stats strip ---------- */}
      <section className="border-y border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-[var(--line)] px-4 sm:grid-cols-4">
          {t.stats.map((s, i) => (
            <div key={i} className="px-3 py-6 text-center">
              <div className="text-2xl font-black text-[var(--brand)] sm:text-3xl">{s.value}</div>
              <div className="mt-1 text-xs text-[var(--ink-2)] sm:text-sm">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Promises ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.promises.map((p, i) => (
            <article key={i} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm transition hover:shadow-md">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--brand-tint)] text-2xl">{p.icon}</div>
              <h3 className="mt-4 text-base font-bold">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-2)]">{p.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- How it works (3 steps) ---------- */}
      <section className="bg-[var(--surface)] py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-black sm:text-3xl">{t.steps.title}</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-3">
            {t.steps.steps.map((s) => (
              <li key={s.n} className="relative rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--brand)] text-lg font-black text-white">{s.n}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-2)]">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Shop-page promise ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid items-center gap-10 rounded-3xl border border-[var(--line)] bg-gradient-to-br from-[var(--brand-tint)] to-white p-7 sm:p-10 lg:grid-cols-2">
          <div>
            <span className="text-3xl">🏪</span>
            <h2 className="mt-3 text-2xl font-black sm:text-3xl">{t.shopPage.title}</h2>
            <p className="mt-3 text-[var(--ink-2)]">{t.shopPage.body}</p>
            <ul className="mt-5 space-y-2.5">
              {t.shopPage.bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ok)] text-xs font-bold text-white" aria-hidden>✓</span>
                  <span className="text-[var(--ink)]">{b}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-lg">
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-500">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 truncate font-mono text-[var(--brand)]">{t.shopPage.urlNote}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {["🥫", "🍬", "📱", "👗", "🏠", "🧴", "🥤", "🧵", "📦"].map((e, i) => (
                <div key={i} className="grid aspect-square place-items-center rounded-lg bg-[var(--bg)] text-2xl">{e}</div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Trust ---------- */}
      <section className="bg-[var(--surface)] py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-black sm:text-3xl">{t.trust.title}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {t.trust.items.map((it, i) => (
              <article key={i} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-6 text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--brand-tint)] text-3xl">{it.icon}</div>
                <h3 className="mt-4 text-lg font-bold">{it.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-2)]">{it.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Fees ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-7 shadow-sm sm:p-10">
          <h2 className="text-2xl font-black sm:text-3xl">{t.fees.title}</h2>
          <p className="mt-3 max-w-2xl text-[var(--ink-2)]">{t.fees.body}</p>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            {t.fees.points.map((p, i) => (
              <div key={i} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5 text-center">
                <div className="text-sm font-semibold text-[var(--ink-2)]">{p.label}</div>
                <div className="mt-1 text-2xl font-black text-[var(--brand)]">{p.value}</div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm text-[var(--ink-3)]">{t.fees.note}</p>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="bg-[var(--surface)] py-16">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-2xl font-black sm:text-3xl">{t.faq.title}</h2>
          <div className="mt-8 space-y-3">
            {t.faq.items.map((f, i) => (
              <details key={i} className="group rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between gap-3 text-base font-bold">
                  {f.q}
                  <span aria-hidden className="shrink-0 text-[var(--brand)] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[var(--ink-2)]">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="hero-sidebar text-white">
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h2 className="text-3xl font-black sm:text-4xl">{t.finalCta.title}</h2>
          <p className="mx-auto mt-3 max-w-xl text-teal-50/85">{t.finalCta.body}</p>
          <a
            href={REGISTER_URL}
            className="mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-8 py-4 text-base font-extrabold text-white shadow-xl shadow-amber-900/30 transition hover:bg-[var(--accent-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
          >
            {t.finalCta.cta} <span aria-hidden>→</span>
          </a>
        </div>
      </section>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-8">
        <div className="mx-auto max-w-6xl px-4 text-center text-sm text-[var(--ink-3)]">{t.footer}</div>
      </footer>
    </main>
  );
}

function LangToggle({
  lang,
  setLang,
  label,
  en,
  hi,
}: {
  lang: Lang;
  setLang: (l: Lang) => void;
  label: string;
  en: string;
  hi: string;
}) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 p-0.5 text-xs font-semibold"
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`rounded-md px-2.5 py-1.5 transition ${lang === "en" ? "bg-white text-slate-900" : "text-white/80 hover:text-white"}`}
      >
        {en}
      </button>
      <button
        type="button"
        onClick={() => setLang("hi")}
        aria-pressed={lang === "hi"}
        className={`rounded-md px-2.5 py-1.5 transition ${lang === "hi" ? "bg-white text-slate-900" : "text-white/80 hover:text-white"}`}
      >
        {hi}
      </button>
    </div>
  );
}
