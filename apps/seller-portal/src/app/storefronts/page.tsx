"use client";
import { useEffect, useState } from "react";
import { clientApi, clearSession, getSession, STORE_ROOT_DOMAIN, storeUrl, WEB_MARKETPLACE_URL } from "../../lib/session";
import type { OwnedShop } from "@apnacity/api-client";
import { SellerShell } from "../../components/seller-shell";

type Overview = Awaited<ReturnType<ReturnType<typeof clientApi>["sellerMe"]>>;

const STATUS_TONE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  SUSPENDED: "bg-rose-100 text-rose-800 border-rose-200",
  CLOSED: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function StorefrontsPage() {
  const [hasAuth, setHasAuth] = useState<boolean | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [shops, setShops] = useState<OwnedShop[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: "", cityId: "", description: "" });
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const sess = getSession();
    if (!sess) {
      setHasAuth(false);
      return;
    }
    setHasAuth(true);
    const api = clientApi();
    try {
      const [ov, mine] = await Promise.all([api.sellerMe(), api.myShops()]);
      setOverview(ov);
      setShops(mine);
      if (ov.cities[0]) setForm((p) => ({ ...p, cityId: p.cityId || ov.cities[0]!.id }));
    } catch (err) {
      if (/401|token|missing bearer/i.test((err as Error).message || "") || !getSession()) {
        clearSession();
        setHasAuth(false);
      } else {
        setMsg({ type: "err", text: `Could not load storefronts: ${(err as Error).message}` });
      }
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.cityId) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await clientApi().createShop({
        cityId: form.cityId,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
      });
      setShowNew(false);
      setForm((p) => ({ ...p, name: "", description: "" }));
      setMsg({ type: "ok", text: `🎉 Storefront created at ${storeUrl(r.slug)}. Open it below to add your logo & banner.` });
      await refresh();
    } catch (err) {
      const m = (err as Error).message || "";
      setMsg({
        type: "err",
        text: /DUPLICATE_NAME|409/i.test(m)
          ? "You already have a storefront with that name in this city. Pick a different name or city."
          : /SELLER_NOT_APPROVED|403/i.test(m)
            ? "Your seller KYC must be approved before you can open a storefront. Approve it from the dashboard first."
            : `Could not create storefront: ${m}`,
      });
    } finally {
      setBusy(false);
    }
  }

  if (hasAuth === false) {
    if (typeof window !== "undefined") location.href = "/seller/login";
    return null;
  }

  const kyc = overview?.seller?.status ?? null;
  const canCreate = kyc === "APPROVED";

  return (
    <SellerShell
      active="storefronts"
      userName={overview?.user?.name}
      sellerName={overview?.seller?.displayName}
      kycStatus={kyc}
      pendingOrdersCount={overview?.stats.pendingOrders ?? 0}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
              🏪 Storefront Management
            </span>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">Your Storefronts</h1>
            <p className="text-sm text-slate-500">Create, brand, and manage your city storefronts. Each gets its own subdomain.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            disabled={!canCreate}
            title={canCreate ? undefined : "Approve your seller KYC first"}
            className="rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 hover:from-teal-800 hover:to-emerald-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm disabled:opacity-50"
          >
            + New Storefront
          </button>
        </div>

        {msg && (
          <div
            role="alert"
            className={`rounded-2xl border p-4 text-xs font-semibold ${
              msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {msg.text}
          </div>
        )}

        {!canCreate && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900" role="status">
            Your seller KYC status is <b>{kyc ?? "UNREGISTERED"}</b>. Approve it on the{" "}
            <a href="/seller" className="underline">dashboard</a> to open storefronts.
          </div>
        )}

        {showNew && canCreate && (
          <form onSubmit={handleCreate} className="rounded-3xl border border-teal-200 bg-white p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">Launch a New Storefront</h2>
              <button type="button" onClick={() => setShowNew(false)} className="text-xs text-slate-400 hover:text-slate-700">
                ✕ Close
              </button>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="sf-name" className="block text-xs font-semibold text-slate-700 mb-1">Storefront Name *</label>
                <input
                  id="sf-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Bagga Electronics"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sf-city" className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                <select
                  id="sf-city"
                  required
                  value={form.cityId}
                  onChange={(e) => setForm({ ...form, cityId: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                >
                  {overview?.cities.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.stateName})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sf-desc" className="block text-xs font-semibold text-slate-700 mb-1">Tagline (optional)</label>
                <input
                  id="sf-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Trusted local electronics & daily essentials"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
            <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-2.5 text-xs font-mono font-bold text-slate-800">
              https://{(form.name || "your-shop").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "your-shop"}.{STORE_ROOT_DOMAIN}
            </div>
            <button type="submit" disabled={busy || !form.name || !form.cityId} className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">
              {busy ? "Creating…" : "Create Storefront"}
            </button>
          </form>
        )}

        {shops.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/60 p-10 text-center">
            <div className="text-4xl">🏪</div>
            <h2 className="mt-3 text-lg font-extrabold text-slate-900">No storefronts yet</h2>
            <p className="mt-1 text-sm text-slate-500">Create your first city storefront to start selling. You can add branding and settings after.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shops.map((s) => (
              <a
                key={s.id}
                href={`/seller/storefronts/${s.id}`}
                className="group rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden hover:border-teal-300 hover:shadow-md transition"
              >
                <div className="h-24 bg-gradient-to-br from-teal-100 to-emerald-50 relative">
                  {s.bannerUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.bannerUrl} alt="" className="h-full w-full object-cover" />
                  )}
                  <span className={`absolute top-2 right-2 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${STATUS_TONE[s.status] ?? STATUS_TONE.CLOSED}`}>
                    {s.status}
                  </span>
                </div>
                <div className="p-4 -mt-8">
                  <div className="h-14 w-14 rounded-2xl border-2 border-white bg-white shadow grid place-items-center overflow-hidden">
                    {s.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.logoUrl} alt={`${s.name} logo`} className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xl font-black text-teal-700">{s.name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="mt-2 text-base font-extrabold text-slate-900 truncate">{s.name}</div>
                  <div className="text-xs text-slate-500">📍 {s.cityName}</div>
                  <div className="mt-1 text-xs font-mono text-teal-700 truncate">{s.slug}.{STORE_ROOT_DOMAIN}</div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-600"><b>{s.listingCount}</b> products</span>
                    <span className="font-bold text-teal-700 group-hover:underline">Manage →</span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}

        {shops.length > 0 && (
          <p className="text-center text-xs text-slate-400">
            Public storefronts are served on the{" "}
            <a href={WEB_MARKETPLACE_URL} target="_blank" rel="noreferrer" className="text-teal-700 font-semibold hover:underline">
              customer marketplace ↗
            </a>
          </p>
        )}
      </div>
    </SellerShell>
  );
}
