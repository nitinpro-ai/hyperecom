"use client";
import { useCallback, useEffect, useState } from "react";
import type { AdminSellerRow, AdminCustomerRow } from "@apnacity/api-client";
import { ADMIN_ROLES, clearSession, clientApi, getSession, inr, logoutSession, setSession as persistSession, type AdminSession } from "../lib/session";

type Tab = "overview" | "sellers" | "customers" | "kyc" | "shops";

interface Overview {
  totalSellers: number; pendingKyc: number; totalShops: number; activeShops: number;
  totalCustomers: number; totalOrders: number; totalRiders: number; gmvPaise: number;
}
type ShopRow = { id: string; name: string; slug: string; status: string; cityName: string; sellerName: string; sellerStatus: string; host: string; sslStatus: string; listingCount: number; createdAt: string };
type KycRow = { id: string; legalName: string; displayName: string; kycSubmittedAt: string | null };

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "overview", label: "Overview", icon: "📊" },
  { key: "sellers", label: "Sellers", icon: "🏪" },
  { key: "customers", label: "Customers", icon: "👥" },
  { key: "kyc", label: "KYC Queue", icon: "🛡️" },
  { key: "shops", label: "Storefronts", icon: "🌐" },
];

export default function AdminHomePage() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [booted, setBooted] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [sellers, setSellers] = useState<AdminSellerRow[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [kyc, setKyc] = useState<KycRow[]>([]);
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    const api = clientApi();
    try {
      const [ov, s, c, k, sh] = await Promise.all([
        api.adminOverview(),
        api.adminSellers({ q, status: status || undefined, limit: 200 }),
        api.adminCustomers({ q, limit: 200 }),
        api.adminKycQueue(),
        api.adminShops({ q, limit: 150 }),
      ]);
      setOverview(ov); setSellers(s); setCustomers(c); setKyc(k); setShops(sh);
    } catch (e) {
      const m = (e as Error).message || "";
      if (/401|token|missing bearer/i.test(m) || !getSession()) { clearSession(); setSession(null); }
      setMsg({ tone: "err", text: `Could not load data: ${m}` });
    }
  }, [q, status]);

  useEffect(() => {
    const s = getSession();
    if (s && s.user.roles.some((r) => ADMIN_ROLES.includes(r))) setSession(s);
    else { clearSession(); setSession(null); }
    setBooted(true);
  }, []);

  useEffect(() => { if (session) void load(); }, [session, load]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const s = await clientApi().loginEmail({ email: email.trim().toLowerCase(), password });
      if (!s.user.roles.some((r) => ADMIN_ROLES.includes(r))) {
        setMsg({ tone: "err", text: "This global console requires the SUPER_ADMIN role." });
        return;
      }
      persistSession(s);
      setSession(s);
    } catch (err) { setMsg({ tone: "err", text: `Sign in failed: ${(err as Error).message}` }); }
    finally { setBusy(false); }
  }

  async function doSellerAction(id: string, action: "approve" | "reject" | "suspend", reason?: string) {
    setBusy(true); setMsg(null);
    try {
      const api = clientApi();
      if (action !== "approve") {
        const entered = reason || window.prompt(`${action === "reject" ? "Rejection" : "Suspension"} reason (required)`);
        if (!entered?.trim()) return;
        reason = entered.trim();
      }
      if (action === "approve") await api.adminApproveSeller(id);
      if (action === "reject") await api.adminRejectSeller(id, reason!);
      if (action === "suspend") await api.adminSuspendSeller(id, reason!);
      setMsg({ tone: "ok", text: `Seller ${action === "approve" ? "approved" : action === "reject" ? "rejected" : "suspended"}.` });
      await load();
    } catch (e) { setMsg({ tone: "err", text: `Action failed: ${(e as Error).message}` }); }
    finally { setBusy(false); }
  }

  async function doShopAction(shop: ShopRow, action: "approve" | "suspend" | "reject" | "delete") {
    let reason: string | undefined;
    let confirmName: string | undefined;
    if (action !== "approve") {
      const entered = window.prompt(`Reason to ${action} ${shop.name} (required)`);
      if (!entered?.trim()) return;
      reason = entered.trim();
    }
    if (action === "delete") {
      const entered = window.prompt(`This removes the store from public view and preserves order history. Type "${shop.name}" to confirm:`);
      if (entered !== shop.name) return;
      confirmName = entered;
    }
    setBusy(true); setMsg(null);
    try {
      await clientApi().adminShopAction(shop.id, action, reason, confirmName);
      setMsg({ tone: "ok", text: action === "delete" ? "Store deleted from public view. Order history retained." : "Store status updated. Previously paused products stay paused until republished." });
      await load();
    } catch (e) { setMsg({ tone: "err", text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  async function doCustomerStatus(id: string, status: "ACTIVE" | "BLOCKED") {
    setBusy(true); setMsg(null);
    try {
      const reason = status === "BLOCKED" ? window.prompt("Block reason (required)") || "" : undefined;
      await clientApi().adminSetCustomerStatus(id, status, reason);
      setMsg({ tone: "ok", text: `Customer ${status === "BLOCKED" ? "blocked" : "activated"}.` });
      await load();
    } catch (e) { setMsg({ tone: "err", text: `Action failed: ${(e as Error).message}` }); }
    finally { setBusy(false); }
  }

  if (!booted) return <div className="min-h-screen grid place-items-center text-slate-400">Loading…</div>;

  if (!session) {
    return (
      <div className="min-h-screen hero-sidebar text-white grid place-items-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-600 text-xl font-black text-slate-950">A</span>
            <div>
              <div className="text-lg font-extrabold">ApnaCee Admin</div>
              <p className="text-xs text-teal-200/75">Platform operations console</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-teal-100/80">Admin Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@apnacee.com" className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-teal-100/80">Password</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 outline-none" />
            </div>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 disabled:opacity-50">{busy ? "Signing in…" : "Sign in to Admin"}</button>
            {msg && <div className={`rounded-xl border p-3 text-xs font-semibold ${msg.tone === "ok" ? "border-emerald-300 bg-emerald-400/10 text-emerald-200" : "border-rose-300 bg-rose-400/10 text-rose-200"}`}>{msg.text}</div>}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hero-sidebar w-60 shrink-0 space-y-2 p-4 text-white">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-lg font-black text-slate-950">A</span>
          <div>
            <div className="text-base font-extrabold">ApnaCee Admin</div>
            <div className="text-[11px] text-teal-200/70">{session.user.name || "Operator"}</div>
          </div>
        </div>
        <nav className="space-y-1">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${tab === t.key ? "bg-gradient-to-r from-teal-500/30 to-emerald-500/15 text-white border border-teal-400/40" : "text-slate-300 hover:bg-white/8"}`}>
              <span>{t.icon}</span>
              <span>{t.label}</span>
              {t.key === "kyc" && kyc.length > 0 && <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">{kyc.length}</span>}
            </button>
          ))}
        </nav>
        <div className="pt-6">
          <button onClick={async () => { await logoutSession(); setSession(null); }} className="w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-sm text-slate-300 hover:bg-white/10">Logout</button>
        </div>
      </aside>
      <main className="flex-1 bg-slate-50 p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{TABS.find((t) => t.key === tab)?.label}</h1>
              <p className="text-sm text-slate-500">Manage ApnaCee sellers, customers and storefronts.</p>
            </div>
            {msg && <div className={`rounded-xl border p-3 text-xs font-semibold ${msg.tone === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{msg.text}</div>}
          </div>
          {tab === "overview" && overview && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: "Sellers", val: overview.totalSellers, sub: `${overview.pendingKyc} pending KYC`, tone: "from-emerald-500/10 to-teal-500/5 border-emerald-200" },
                { label: "Storefronts", val: overview.totalShops, sub: `${overview.activeShops} active`, tone: "from-teal-500/10 to-cyan-500/5 border-teal-200" },
                { label: "Customers", val: overview.totalCustomers, sub: `${overview.totalRiders} riders`, tone: "from-amber-500/15 to-orange-500/5 border-amber-300" },
                { label: "Orders", val: overview.totalOrders, sub: inr(overview.gmvPaise), tone: "from-slate-500/10 to-slate-500/5 border-slate-200" },
              ].map((k) => (
                <div key={k.label} className={`rounded-3xl border bg-gradient-to-br bg-white ${k.tone} p-5 shadow-sm`}>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{k.label}</div>
                  <div className="mt-2 text-3xl font-black text-slate-900">{k.val}</div>
                  <div className="mt-1 text-[11px] font-medium text-slate-500">{k.sub}</div>
                </div>
              ))}
            </div>
          )}
          {tab !== "overview" && (
            <div className="mb-4 flex flex-wrap gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name / email / phone / PAN…" className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm" />
              {tab === "sellers" && (
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm">
                  <option value="">All statuses</option>
                  {["DRAFT", "KYC_PENDING", "APPROVED", "SUSPENDED", "REJECTED"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              )}
            </div>
          )}
          {tab === "sellers" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Seller</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Shops</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellers.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No sellers found.</td></tr>}
                  {sellers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{s.displayName}</div>
                        <div className="text-xs text-slate-500">{s.legalName} · {s.businessType}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{s.user.email ?? "—"}</div>
                        <div>{s.user.phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" : s.status === "KYC_PENDING" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{s.status}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.shops.length} shop(s)</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {s.status !== "APPROVED" && <button disabled={busy} onClick={() => doSellerAction(s.id, "approve")} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white">{s.status === "SUSPENDED" ? "Reinstate" : "Approve"}</button>}
                          {s.status === "KYC_PENDING" && <button disabled={busy} onClick={() => doSellerAction(s.id, "reject")} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700">Reject</button>}
                          {s.status === "APPROVED" && <button disabled={busy} onClick={() => doSellerAction(s.id, "suspend")} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700">Suspend</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "customers" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No customers found.</td></tr>}
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.roles.join(", ") || "CUSTOMER"}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{c.email ?? "—"}</div>
                        <div>{c.phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${c.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}`}>{c.status}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{c.orderCount} · {c.addressCount} addr</td>
                      <td className="px-4 py-3 text-right">
                        {c.status === "ACTIVE"
                          ? <button disabled={busy} onClick={() => doCustomerStatus(c.id, "BLOCKED")} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700">Block</button>
                          : <button disabled={busy} onClick={() => doCustomerStatus(c.id, "ACTIVE")} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white">Activate</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "kyc" && (
            <div className="space-y-2">
              {kyc.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-slate-500">No sellers awaiting KYC approval. 🎉</div>}
              {kyc.map((k) => (
                <div key={k.id} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div>
                    <div className="font-bold text-slate-900">{k.displayName}</div>
                    <div className="text-xs text-slate-500">{k.legalName} · submitted {k.kycSubmittedAt ? new Date(k.kycSubmittedAt).toLocaleDateString() : "—"}</div>
                  </div>
                  <button disabled={busy} onClick={() => doSellerAction(k.id, "approve")} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">Approve KYC</button>
                </div>
              ))}
            </div>
          )}

          {tab === "shops" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Storefront</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Seller</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Listings</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shops.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No storefronts found.</td></tr>}
                  {shops.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="font-mono text-xs text-teal-700">{s.host}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.cityName}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.sellerName}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{s.status}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.listingCount}</td>
                      <td className="px-4 py-3"><div className="flex flex-wrap gap-2">
                        {s.status !== "CLOSED" && s.status !== "ACTIVE" && s.sellerStatus === "APPROVED" && <button disabled={busy} onClick={() => doShopAction(s, "approve")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white">Approve / Reopen</button>}
                        {s.status === "ACTIVE" && <button disabled={busy} onClick={() => doShopAction(s, "suspend")} className="rounded-lg border px-3 py-2 text-xs font-bold">Suspend</button>}
                        {s.status === "PENDING" && <button disabled={busy} onClick={() => doShopAction(s, "reject")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs text-rose-700">Reject</button>}
                        {s.status !== "CLOSED" && <button disabled={busy} onClick={() => doShopAction(s, "delete")} className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-bold text-white">Delete store</button>}
                        {s.status === "CLOSED" && <span className="text-xs text-slate-500">Closed — history retained</span>}
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
