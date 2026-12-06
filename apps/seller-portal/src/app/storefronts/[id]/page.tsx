"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { clientApi, clearSession, getSession, inr, STORE_ROOT_DOMAIN, WEB_MARKETPLACE_URL } from "../../../lib/session";
import type { OwnedShop } from "@apnacity/api-client";
import { SellerShell } from "../../../components/seller-shell";

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function StorefrontDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const shopId = params?.id;
  const [hasAuth, setHasAuth] = useState<boolean | null>(null);
  const [shop, setShop] = useState<OwnedShop | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [profile, setProfile] = useState({ name: "", description: "" });
  const [settings, setSettings] = useState({ deliveryMode: "BOTH", returnPolicyText: "", minOrder: 0, locale: "EN" });
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<string>("");

  async function load() {
    const sess = getSession();
    if (!sess) {
      setHasAuth(false);
      return;
    }
    setHasAuth(true);
    try {
      const s = await clientApi().getShop(shopId!);
      setShop(s);
      setProfile({ name: s.name, description: s.description ?? "" });
      setSettings({
        deliveryMode: s.settings?.deliveryMode ?? "BOTH",
        returnPolicyText: s.settings?.returnPolicyText ?? "",
        minOrder: s.settings ? Math.round(s.settings.minOrderPaise / 100) : 0,
        locale: s.settings?.locale ?? "EN",
      });
    } catch (err) {
      const m = (err as Error).message || "";
      if (/401|token|missing bearer/i.test(m) || !getSession()) {
        clearSession();
        setHasAuth(false);
      } else if (/403|404|FORBIDDEN|NOT_FOUND/i.test(m)) {
        setNotFound(true);
      } else {
        setMsg({ type: "err", text: `Could not load storefront: ${m}` });
      }
    }
  }

  useEffect(() => {
    if (shopId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!shop) return;
    setBusy("profile");
    setMsg(null);
    try {
      const updated = await clientApi().updateShop(shop.id, {
        name: profile.name.trim(),
        description: profile.description.trim() || null,
      });
      setShop(updated);
      setMsg({ type: "ok", text: "Storefront details saved." });
    } catch (err) {
      const m = (err as Error).message || "";
      setMsg({
        type: "err",
        text: /DUPLICATE_NAME|409/i.test(m)
          ? "You already have a storefront with that name in this city."
          : `Could not save: ${m}`,
      });
    } finally {
      setBusy("");
    }
  }

  async function uploadBranding(kind: "LOGO" | "BANNER", file: File) {
    if (!shop) return;
    if (!file.type.startsWith("image/")) {
      setMsg({ type: "err", text: "Please choose an image file (JPG, PNG, or WebP)." });
      return;
    }
    setBusy(kind);
    setMsg(null);
    try {
      const dataBase64 = await fileToBase64(file);
      const up = await clientApi().uploadImageBase64({
        mime: file.type,
        dataBase64,
        filename: file.name,
        shopId: shop.id,
        kind,
      });
      const updated = await clientApi().updateShop(shop.id, kind === "LOGO" ? { logoMediaId: up.mediaId } : { bannerMediaId: up.mediaId });
      setShop(updated);
      setMsg({ type: "ok", text: `${kind === "LOGO" ? "Logo" : "Banner"} updated.` });
    } catch (err) {
      setMsg({ type: "err", text: `Upload failed: ${(err as Error).message}` });
    } finally {
      setBusy("");
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!shop) return;
    setBusy("settings");
    setMsg(null);
    try {
      const updated = await clientApi().updateShopSettings(shop.id, {
        deliveryMode: settings.deliveryMode as "SELF" | "PLATFORM" | "BOTH",
        returnPolicyText: settings.returnPolicyText.trim() || null,
        minOrderPaise: Math.max(0, Math.round(settings.minOrder)) * 100,
        locale: settings.locale as "EN" | "HI",
      });
      setShop(updated);
      setMsg({ type: "ok", text: "Storefront settings saved." });
    } catch (err) {
      setMsg({ type: "err", text: `Could not save settings: ${(err as Error).message}` });
    } finally {
      setBusy("");
    }
  }

  async function toggleStatus() {
    if (!shop) return;
    const next = shop.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusy("status");
    setMsg(null);
    try {
      const updated = await clientApi().updateShop(shop.id, { status: next });
      setShop(updated);
      setMsg({ type: "ok", text: next === "ACTIVE" ? "Storefront re-activated." : "Storefront paused (hidden from customers)." });
    } catch (err) {
      setMsg({ type: "err", text: `Could not change status: ${(err as Error).message}` });
    } finally {
      setBusy("");
    }
  }

  if (hasAuth === false) {
    if (typeof window !== "undefined") location.href = "/seller/login";
    return null;
  }

  if (notFound) {
    return (
      <SellerShell active="storefronts">
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
          <div className="text-4xl">🔒</div>
          <h1 className="mt-3 text-lg font-extrabold text-slate-900">Storefront not found</h1>
          <p className="mt-1 text-sm text-slate-600">This storefront doesn’t exist or doesn’t belong to your account.</p>
          <button onClick={() => router.push("/storefronts")} className="mt-4 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white">
            ← Back to My Storefronts
          </button>
        </div>
      </SellerShell>
    );
  }

  const inputCls = "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:ring-1 focus:ring-teal-500";

  return (
    <SellerShell
      active="storefronts"
      activeShop={shop ? { id: shop.id, name: shop.name, slug: shop.slug, cityName: shop.cityName, host: shop.host } : null}
    >
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <a href="/seller/storefronts" className="text-xs font-bold text-teal-700 hover:underline">← All storefronts</a>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{shop?.name ?? "Loading…"}</h1>
            {shop && <p className="text-sm text-slate-500">📍 {shop.cityName} · <span className="font-mono text-teal-700">{shop.slug}.{STORE_ROOT_DOMAIN}</span></p>}
          </div>
          {shop && (
            <div className="flex items-center gap-2">
              <a
                href={`${WEB_MARKETPLACE_URL}/search?shopId=${encodeURIComponent(shop.id)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Open public URL ↗
              </a>
              <button
                onClick={toggleStatus}
                disabled={busy === "status"}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${shop.status === "ACTIVE" ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"}`}
              >
                {busy === "status" ? "…" : shop.status === "ACTIVE" ? "Pause Storefront" : "Re-activate"}
              </button>
            </div>
          )}
        </div>

        {msg && (
          <div role="alert" className={`rounded-2xl border p-4 text-xs font-semibold ${msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
            {msg.text}
          </div>
        )}

        {!shop ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">Loading storefront…</div>
        ) : (
          <>
            {/* Branding */}
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-slate-900">🎨 Branding</h2>
              <p className="text-xs text-slate-500">Upload a square logo and a wide banner. Changes preview instantly and appear on your public storefront.</p>

              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="h-32 bg-gradient-to-br from-teal-100 to-emerald-50 relative">
                  {shop.bannerUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={shop.bannerUrl} alt="Storefront banner" className="h-full w-full object-cover" />
                  )}
                  <label className="absolute bottom-2 right-2 cursor-pointer rounded-lg bg-slate-900/70 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-900">
                    {busy === "BANNER" ? "Uploading…" : "📤 Change Banner"}
                    <input type="file" accept="image/*" className="hidden" disabled={busy === "BANNER"} onChange={(e) => e.target.files?.[0] && uploadBranding("BANNER", e.target.files[0])} />
                  </label>
                </div>
                <div className="flex items-center gap-4 p-4 -mt-10">
                  <div className="h-20 w-20 rounded-2xl border-4 border-white bg-white shadow grid place-items-center overflow-hidden shrink-0">
                    {shop.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={shop.logoUrl} alt={`${shop.name} logo`} className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-2xl font-black text-teal-700">{shop.name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <label className="mt-8 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                    {busy === "LOGO" ? "Uploading…" : "📤 Upload Logo"}
                    <input type="file" accept="image/*" className="hidden" disabled={busy === "LOGO"} onChange={(e) => e.target.files?.[0] && uploadBranding("LOGO", e.target.files[0])} />
                  </label>
                </div>
              </div>
            </section>

            {/* Details */}
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <form onSubmit={saveProfile} className="space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">🏷️ Storefront Details</h2>
                <div>
                  <label htmlFor="d-name" className="block text-xs font-semibold text-slate-700 mb-1">Storefront Name *</label>
                  <input id="d-name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className={inputCls} />
                  <p className="mt-1 text-[11px] text-slate-400">Renaming does not change your existing subdomain ({shop.slug}).</p>
                </div>
                <div>
                  <label htmlFor="d-desc" className="block text-xs font-semibold text-slate-700 mb-1">Tagline / Description</label>
                  <textarea id="d-desc" rows={2} value={profile.description} onChange={(e) => setProfile({ ...profile, description: e.target.value })} className={inputCls} />
                </div>
                <button type="submit" disabled={busy === "profile" || !profile.name.trim()} className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                  {busy === "profile" ? "Saving…" : "Save Details"}
                </button>
              </form>
            </section>

            {/* Settings */}
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <form onSubmit={saveSettings} className="space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">⚙️ Storefront Settings</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="s-delivery" className="block text-xs font-semibold text-slate-700 mb-1">Delivery Mode</label>
                    <select id="s-delivery" value={settings.deliveryMode} onChange={(e) => setSettings({ ...settings, deliveryMode: e.target.value })} className={`${inputCls} bg-white`}>
                      <option value="BOTH">Both (self + platform)</option>
                      <option value="SELF">Self delivery</option>
                      <option value="PLATFORM">Platform delivery</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="s-min" className="block text-xs font-semibold text-slate-700 mb-1">Minimum Order (₹)</label>
                    <input id="s-min" type="number" min={0} value={settings.minOrder} onChange={(e) => setSettings({ ...settings, minOrder: Number(e.target.value) })} className={inputCls} />
                    <p className="mt-1 text-[11px] text-slate-400">Currently {inr(settings.minOrder * 100)}</p>
                  </div>
                </div>
                <div>
                  <label htmlFor="s-return" className="block text-xs font-semibold text-slate-700 mb-1">Return Policy</label>
                  <textarea id="s-return" rows={2} value={settings.returnPolicyText} onChange={(e) => setSettings({ ...settings, returnPolicyText: e.target.value })} placeholder="e.g. 7-day returns on unopened items." className={inputCls} />
                </div>
                <div>
                  <label htmlFor="s-locale" className="block text-xs font-semibold text-slate-700 mb-1">Primary Language</label>
                  <select id="s-locale" value={settings.locale} onChange={(e) => setSettings({ ...settings, locale: e.target.value })} className={`${inputCls} bg-white max-w-[200px]`}>
                    <option value="EN">English</option>
                    <option value="HI">हिन्दी (Hindi)</option>
                  </select>
                </div>
                <button type="submit" disabled={busy === "settings"} className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                  {busy === "settings" ? "Saving…" : "Save Settings"}
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </SellerShell>
  );
}
