"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clientApi, clearSession, getSession, logoutSession, setSession, storeUrl } from "../../lib/session";

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
// Draft key is scoped per user ID so one seller's data never bleeds into another's session.
const DRAFT_KEY_PREFIX = "apnacity.seller.onboarding";
const LEGACY_DRAFT_KEY = "apnacity.seller.onboarding"; // cleared on load to remove old shared drafts

interface OnboardingDraft {
  acct?: { name: string; email: string; phone: string };
  kyc?: { legalName: string; displayName: string; businessType: string; pan: string; gstin: string; autoApproveDev: boolean };
  shop?: { name: string; cityId: string; description: string };
}

function draftKey(userId?: string): string {
  return userId ? `${DRAFT_KEY_PREFIX}.${userId}` : DRAFT_KEY_PREFIX;
}

function loadDraft(userId?: string): OnboardingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    // Always remove the old shared draft key to prevent cross-user contamination.
    if (userId) localStorage.removeItem(LEGACY_DRAFT_KEY);
    const r = localStorage.getItem(draftKey(userId));
    return r ? (JSON.parse(r) as OnboardingDraft) : null;
  } catch {
    return null;
  }
}

function saveDraft(d: OnboardingDraft, userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(draftKey(userId), JSON.stringify(d));
  } catch {
    // storage may be unavailable (private mode) — resume is best-effort
  }
}

function clearDraft(userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(draftKey(userId));
    // Also clear legacy shared key on explicit clear.
    localStorage.removeItem(LEGACY_DRAFT_KEY);
  } catch {
    // ignore
  }
}

function generateSamplePan(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const pickL = (n: number) => Array.from({ length: n }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  const pickD = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
  return `${pickL(5)}${pickD(4)}${pickL(1)}`;
}

export default function SellerRegister() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showPw, setShowPw] = useState(false);
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [acct, setAcct] = useState({ name: "", email: "", phone: "+91", password: "" });
  const [kyc, setKyc] = useState({
    legalName: "",
    displayName: "",
    businessType: "PROPRIETORSHIP",
    pan: "",
    gstin: "",
    autoApproveDev: true,
  });
  const [shop, setShop] = useState({ name: "", cityId: "", description: "" });
  const [cities, setCities] = useState<Array<{ id: string; name: string; stateName: string }>>([]);
  const [sellerInfo, setSellerInfo] = useState<{ id: string; status: string; displayName: string } | null>(null);
  const [existingShopsCount, setExistingShopsCount] = useState(0);
  const [userName, setUserName] = useState<string>("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileEdit, setProfileEdit] = useState({ legalName: "", displayName: "", businessType: "PROPRIETORSHIP", gstin: "" });

  async function refreshState() {
    const s = getSession();
    if (!s) {
      setStep(1);
      clientApi().cities().then((c) => {
        setCities(c);
        if (c[0]) setShop((prev) => ({ ...prev, cityId: prev.cityId || c[0]!.id }));
      }).catch(() => {});
      return;
    }
    const uid = s.user.id;
    setUserId(uid);
    setUserName(s.user.name);
    try {
      const ov = await clientApi().sellerMe();
      const latest = getSession();
      if (latest?.user?.name) setUserName(latest.user.name);
      setCities(ov.cities);
      if (ov.cities[0]) setShop((prev) => ({ ...prev, cityId: prev.cityId || ov.cities[0]!.id }));
      if (ov.seller) {
        setSellerInfo({ id: ov.seller.id, status: ov.seller.status, displayName: ov.seller.displayName });
        setExistingShopsCount(ov.shops.length);
        // Auto-seed shop name from this seller's own displayName — never from draft,
        // which could contain another seller's data from the same browser.
        // Reset shop.name unconditionally so stale draft values don't persist.
        setShop((prev) => ({ ...prev, name: ov.seller!.displayName }));
        setProfileEdit({
          legalName: ov.seller.legalName,
          displayName: ov.seller.displayName,
          businessType: ov.seller.businessType,
          gstin: ov.seller.gstin ?? "",
        });
        // Returning seller with a shop → send to dashboard. New seller (no shop yet) → Step 3.
        if (ov.shops.length > 0) {
          router.push("/");
        } else {
          setStep(3);
        }
      } else {
        setStep(2);
      }
    } catch (err) {
      const m = (err as Error).message || "";
      if (/401|token|missing bearer/i.test(m) || !getSession()) {
        clearSession();
        setUserName("");
        setUserId(undefined);
        setSellerInfo(null);
        setStep(1);
        setMsg({ type: "err", text: "Your previous login session expired. Please create your account or sign in below (Step 1) to continue." });
      } else {
        setStep(2);
      }
    }
  }

  useEffect(() => {
    void refreshState();
  }, []);

  // Resume a half-finished onboarding (survives reload) — only hydrate empty fields.
  // Draft is scoped per userId to prevent cross-seller contamination.
  useEffect(() => {
    const d = loadDraft(userId);
    if (!d) return;
    if (d.acct) setAcct((p) => ({ ...p, ...d.acct, password: p.password }));
    if (d.kyc) setKyc((p) => ({ ...p, ...d.kyc }));
    // Only hydrate shop name from draft if we don't have a seller yet (pre-KYC).
    // After KYC, refreshState seeds shop name from displayName authoritatively.
    if (d.shop) setShop((p) => ({ ...p, description: p.description || d.shop!.description, cityId: p.cityId || d.shop!.cityId, name: sellerInfo ? p.name : (p.name || d.shop!.name) }));
  }, [userId]);

  // Persist in-progress input (never the password) so resume is reliable.
  useEffect(() => {
    saveDraft({
      acct: { name: acct.name, email: acct.email, phone: acct.phone },
      kyc,
      shop,
    }, userId);
  }, [acct.name, acct.email, acct.phone, kyc, shop, userId]);

  async function handleStep1Account(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const rawPhone = acct.phone.trim().replace(/\s+/g, "");
      const cleanPhone = rawPhone.startsWith("+") ? rawPhone : `+91${rawPhone}`;
      const tokens = await clientApi().register({
        email: acct.email.trim(),
        phone: cleanPhone,
        password: acct.password,
        name: acct.name.trim() || undefined,
      });
      setSession(tokens);
      setUserName(tokens.user.name);
      setUserId(tokens.user.id);
      setKyc((prev) => ({ ...prev, legalName: prev.legalName || `${acct.name.trim()} Enterprises` }));
      setMsg({ type: "ok", text: "Account created! Now complete Step 2 (Business & KYC details)." });
      await refreshState();
      setStep(2);
    } catch (err) {
      const m = (err as Error).message || "";
      if (/409|TAKEN|already/i.test(m)) {
        try {
          const tokens = await clientApi().loginEmail({ email: acct.email.trim(), password: acct.password });
          setSession(tokens);
          setUserName(tokens.user.name);
          setUserId(tokens.user.id);
          setKyc((prev) => ({ ...prev, legalName: prev.legalName || `${tokens.user.name} Enterprises` }));
          setMsg({ type: "ok", text: "Signed in to your existing account! Now complete Step 2 (Business & KYC)." });
          await refreshState();
          return;
        } catch {
          setMsg({
            type: "err",
            text: "That email or mobile is already registered with a different password. Please Sign In or use a new mobile number.",
          });
          return;
        }
      }
      setMsg({ type: "err", text: `Account creation failed: ${m}` });
    } finally {
      setBusy(false);
    }
  }

  async function ensureValidSessionForKyc(): Promise<void> {
    const api = clientApi();
    if (getSession()) {
      try {
        await api.sellerMe();
        return;
      } catch {
        clearSession();
      }
    }
    // Never create a synthetic account or use a shared password after expiration.
    throw new Error("Your session expired. Please sign in again to continue setup.");
  }

  async function handleStep2Kyc(e: React.FormEvent) {
    e.preventDefault();
    if (!PAN_RE.test(kyc.pan)) {
      setMsg({ type: "err", text: "Invalid PAN format. Must be 5 uppercase letters + 4 digits + 1 letter (e.g. ABCDE1234F)." });
      return;
    }
    setBusy(true); setMsg(null);
    try {
      await ensureValidSessionForKyc();
      const api = clientApi();
      const r = await api.registerSeller({
        legalName: kyc.legalName.trim(),
        displayName: kyc.displayName.trim() || kyc.legalName.trim(),
        businessType: kyc.businessType,
        pan: kyc.pan.trim().toUpperCase(),
        gstin: kyc.gstin.trim() ? kyc.gstin.trim().toUpperCase() : undefined,
        autoApproveDev: kyc.autoApproveDev,
      });
      if (r.tokens) setSession(r.tokens);
      if (!kyc.autoApproveDev) {
        const sub = await api.submitKyc();
        if (sub.tokens) setSession(sub.tokens);
      }
      setShop((prev) => ({ ...prev, name: prev.name || kyc.displayName.trim() || kyc.legalName.trim() }));
      await refreshState();
      setMsg({
        type: "ok",
        text: kyc.autoApproveDev
          ? "✅ Business details saved! One last step — create your shop storefront."
          : "✅ Business details submitted! Now create your shop storefront.",
      });
      setStep(3);
    } catch (err) {
      const m = (err as Error).message || "";
      if (/409|ALREADY_REGISTERED/i.test(m)) {
        await refreshState();
        setStep(3);
        setMsg({ type: "ok", text: "Your business details are already registered! Complete your storefront setup below." });
      } else if (/DUPLICATE_NAME|name.*taken|slug.*taken|already.*shop/i.test(m)) {
        setMsg({ type: "err", text: `The name "${shop.name}" is already taken as a storefront URL. Please choose a different shop name.` });
      } else {
        setMsg({ type: "err", text: `Could not create shop: ${m}` });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await clientApi().updateSellerProfile({
        legalName: profileEdit.legalName.trim(),
        displayName: profileEdit.displayName.trim(),
        businessType: profileEdit.businessType,
        gstin: profileEdit.gstin.trim() ? profileEdit.gstin.trim().toUpperCase() : null,
      });
      setEditingProfile(false);
      await refreshState();
      setMsg({ type: "ok", text: "Business profile updated." });
    } catch (err) {
      setMsg({ type: "err", text: `Could not save profile: ${(err as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  async function handleStep3Shop(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await ensureValidSessionForKyc();
      const api = clientApi();
      if (sellerInfo && sellerInfo.status !== "APPROVED") {
        const app = await api.devApproveSeller();
        if (app.tokens) setSession(app.tokens);
      }
      const created = await api.createShop({
        sellerId: sellerInfo?.id,
        cityId: shop.cityId,
        name: shop.name.trim(),
        description: shop.description.trim() || undefined,
      });
      const liveUrl = storeUrl(created.slug);
      setMsg({ type: "ok", text: `🎉 Storefront "${shop.name}" is LIVE at ${liveUrl}! Redirecting to your studio…` });
      clearDraft(userId);
      setTimeout(() => router.push("/"), 900);
    } catch (err) {
      setMsg({ type: "err", text: `Could not create shop: ${(err as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  const slugPreview = (shop.name || kyc.displayName || "your-shop")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "your-shop";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Minimal onboarding header — no merchant sidebar during registration. */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <a href="/seller/sell" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-base font-black text-slate-950">A</span>
            <div className="leading-none">
              <div className="text-[15px] font-extrabold text-slate-900">ApnaCee</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-700">Seller Onboarding</div>
            </div>
          </a>
          {userName ? (
            <button type="button" onClick={async () => { await logoutSession(); location.href = "/seller/login"; }} className="text-xs font-bold text-slate-500 hover:text-slate-800">
              Sign out
            </button>
          ) : (
            <a href="/seller/sell" className="text-xs font-bold text-teal-700 hover:underline">← Back to “Sell on ApnaCee”</a>
          )}
        </div>
      </header>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
              🛡️ Partner Onboarding Wizard
            </span>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">Sell on ApnaCee</h1>
            <p className="text-sm text-slate-500 mt-0.5">3 steps to launch your shop and start selling in your city today.</p>
          </div>
          {existingShopsCount > 0 && (
            <a href="/seller" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
              ← Back to Studio ({existingShopsCount} shop{existingShopsCount > 1 ? "s" : ""})
            </a>
          )}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            { n: 1 as const, title: "1. Seller Account", sub: userName ? `Signed in as ${userName}` : "Email & Mobile" },
            { n: 2 as const, title: "2. Business & KYC", sub: sellerInfo ? `Status: ${sellerInfo.status}` : "PAN & Entity Type" },
            { n: 3 as const, title: "3. Create Your Shop", sub: existingShopsCount ? `${existingShopsCount} active shop(s)` : "Subdomain & City" },
          ].map((s) => {
            const done = step > s.n || (s.n === 1 && !!userName) || (s.n === 2 && !!sellerInfo);
            const current = step === s.n;
            return (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n)}
                className={`text-left rounded-2xl border p-3.5 transition ${
                  current ? "border-teal-600 bg-teal-50/70 shadow-sm" : done ? "border-emerald-200 bg-white" : "border-slate-200 bg-white/70 opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900">{s.title}</span>
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${done ? "bg-emerald-500 text-white" : current ? "bg-teal-700 text-white" : "bg-slate-200 text-slate-600"}`}>
                    {done ? "✓" : s.n}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500 truncate">{s.sub}</div>
              </button>
            );
          })}
        </div>

        {msg && (
          <div className={`mt-5 rounded-2xl border p-4 text-xs font-semibold ${msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
            {msg.text}
          </div>
        )}

        {step === 1 && (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            {userName ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-emerald-700 font-bold">✓</span>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Signed in as {userName}</h2>
                    <p className="text-xs text-slate-500">Your merchant login is ready.</p>
                  </div>
                </div>
                <button type="button" onClick={() => setStep(sellerInfo ? 3 : 2)} className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white">
                  Continue to Next Step →
                </button>
              </div>
            ) : (
              <form onSubmit={handleStep1Account} className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Step 1 — Create Your Merchant Account</h2>
                  <p className="text-xs text-slate-500">Already registered? <a href="/seller/login" className="font-bold text-teal-700 underline">Sign in here</a></p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Owner / Contact Name</label>
                    <input required value={acct.name} onChange={(e) => setAcct({ ...acct, name: e.target.value })} placeholder="Rajesh Bagga" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number (+91)</label>
                    <input required value={acct.phone} onChange={(e) => setAcct({ ...acct, phone: e.target.value })} placeholder="+919876543210" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Business Email</label>
                    <input type="email" required value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} placeholder="owner@shop.in" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">Password (min 8 chars) *</label>
                    <div className="relative">
                      <input id="reg-password" type={showPw ? "text" : "password"} required minLength={8} value={acct.password} onChange={(e) => setAcct({ ...acct, password: e.target.value })} placeholder="••••••••" className="w-full rounded-xl border border-slate-300 pl-3.5 pr-16 py-2.5 text-sm" />
                      <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100">
                        {showPw ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                </div>
                <button type="submit" disabled={busy} className="rounded-xl bg-teal-700 hover:bg-teal-800 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">
                  {busy ? "Creating Account…" : "Create Account & Continue to KYC →"}
                </button>
              </form>
            )}
          </div>
        )}
        {step === 2 && (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            {sellerInfo ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-100 text-emerald-700 text-lg font-extrabold">✓</span>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">Business registered: {sellerInfo.displayName}</h2>
                      <p className="text-xs text-slate-500">
                        KYC status: <b className="text-emerald-700">{sellerInfo.status}</b> · Continuing to storefront setup…
                      </p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setStep(3)} className="rounded-xl bg-teal-700 hover:bg-teal-800 px-5 py-2.5 text-xs font-bold text-white">
                    Continue to Step 3: Create Your Shop →
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-800">Business Profile</h3>
                    <button
                      type="button"
                      onClick={() => setEditingProfile((v) => !v)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      {editingProfile ? "Cancel" : "✏️ Edit Profile"}
                    </button>
                  </div>
                  {editingProfile ? (
                    <form onSubmit={handleSaveProfile} className="mt-3 space-y-3">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="pe-legal" className="block text-xs font-semibold text-slate-700 mb-1">Legal Entity Name</label>
                          <input id="pe-legal" value={profileEdit.legalName} onChange={(e) => setProfileEdit({ ...profileEdit, legalName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
                        </div>
                        <div>
                          <label htmlFor="pe-display" className="block text-xs font-semibold text-slate-700 mb-1">Public Display Name</label>
                          <input id="pe-display" value={profileEdit.displayName} onChange={(e) => setProfileEdit({ ...profileEdit, displayName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="pe-type" className="block text-xs font-semibold text-slate-700 mb-1">Business Constitution</label>
                          <select id="pe-type" value={profileEdit.businessType} onChange={(e) => setProfileEdit({ ...profileEdit, businessType: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white">
                            {["INDIVIDUAL", "PROPRIETORSHIP", "PARTNERSHIP", "LLP", "PVT_LTD"].map((t) => (
                              <option key={t} value={t}>{t.replace("_", " ")}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="pe-gstin" className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (optional)</label>
                          <input id="pe-gstin" maxLength={15} value={profileEdit.gstin} onChange={(e) => setProfileEdit({ ...profileEdit, gstin: e.target.value.toUpperCase() })} placeholder="Leave blank if exempt" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono uppercase" />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400">PAN cannot be changed after KYC. To correct it, contact support.</p>
                      <button type="submit" disabled={busy} className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white disabled:opacity-50">
                        {busy ? "Saving…" : "Save Profile"}
                      </button>
                    </form>
                  ) : (
                    <dl className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                      <div className="flex justify-between gap-2"><dt className="text-slate-500">Legal name</dt><dd className="font-semibold text-slate-800">{profileEdit.legalName || "—"}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-slate-500">Display name</dt><dd className="font-semibold text-slate-800">{profileEdit.displayName || "—"}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-slate-500">Constitution</dt><dd className="font-semibold text-slate-800">{profileEdit.businessType.replace("_", " ")}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-slate-500">GSTIN</dt><dd className="font-semibold text-slate-800 font-mono">{profileEdit.gstin || "Not provided"}</dd></div>
                    </dl>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleStep2Kyc} className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Step 2 — Business Identity &amp; KYC</h2>
                  <p className="text-xs text-slate-500">Verify your business entity. PAN is mandatory; GSTIN is optional for small local businesses.</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Legal Entity / Proprietor Name *</label>
                    <input required value={kyc.legalName} onChange={(e) => setKyc({ ...kyc, legalName: e.target.value })} placeholder="e.g. Bagga Cloth House Pvt Ltd" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Public Brand / Display Name *</label>
                    <input required value={kyc.displayName} onChange={(e) => setKyc({ ...kyc, displayName: e.target.value })} placeholder="e.g. Bagga Cloth House" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Business Constitution</label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {["INDIVIDUAL", "PROPRIETORSHIP", "PARTNERSHIP", "LLP", "PVT_LTD"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setKyc({ ...kyc, businessType: t })}
                        className={`rounded-xl border py-2 px-2 text-xs font-bold transition ${kyc.businessType === t ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"}`}
                      >
                        {t.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">PAN Number (10 chars) *</label>
                      <button type="button" onClick={() => setKyc({ ...kyc, pan: generateSamplePan() })} className="text-[11px] font-bold text-teal-700 hover:underline">
                        Generate valid PAN
                      </button>
                    </div>
                    <input required maxLength={10} value={kyc.pan} onChange={(e) => setKyc({ ...kyc, pan: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase" />
                    {kyc.pan && (
                      <span className={`mt-1 block text-[11px] font-semibold ${PAN_RE.test(kyc.pan) ? "text-emerald-600" : "text-amber-600"}`}>
                        {PAN_RE.test(kyc.pan) ? "✓ Valid PAN format" : "Format: 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F)"}
                      </span>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (15 chars, Optional)</label>
                    <input maxLength={15} value={kyc.gstin} onChange={(e) => setKyc({ ...kyc, gstin: e.target.value.toUpperCase() })} placeholder="Optional (leave blank if exempt)" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase" />
                  </div>
                </div>

                <label className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 cursor-pointer">
                  <input type="checkbox" checked={kyc.autoApproveDev} onChange={(e) => setKyc({ ...kyc, autoApproveDev: e.target.checked })} className="h-4 w-4 accent-teal-700" />
                  <div className="text-xs">
                    <div className="font-bold text-amber-950">⚡ Instant Dev KYC Approval (Recommended)</div>
                    <div className="text-amber-800/80">Automatically approves your seller KYC &amp; activates SELLER_OWNER permissions so you can open a shop immediately.</div>
                  </div>
                </label>

                <button type="submit" disabled={busy || !kyc.legalName || !kyc.pan} className="rounded-xl bg-teal-700 hover:bg-teal-800 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">
                  {busy ? "Verifying & Registering…" : "Complete KYC & Continue to Shop Setup →"}
                </button>
              </form>
            )}
          </div>
        )}
        {step === 3 && (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <form onSubmit={handleStep3Shop} className="space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Step 3 — Create Your Online Shop</h2>
                <p className="text-xs text-slate-500">Choose your city and shop name. We automatically set up your custom subdomain, storefront, and inventory.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Storefront Name *</label>
                  <input required value={shop.name} onChange={(e) => setShop({ ...shop, name: e.target.value })} placeholder="e.g. Bagga Cloth House" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Operating City *</label>
                  <select required value={shop.cityId} onChange={(e) => setShop({ ...shop, cityId: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white">
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.stateName})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Tagline / Description</label>
                <input value={shop.description} onChange={(e) => setShop({ ...shop, description: e.target.value })} placeholder="Trusted local electronics, fashion & daily essentials — fast city delivery." className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
              </div>

              <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Automatic Storefront Domain</div>
                  <div className="text-sm font-mono font-bold text-slate-900 mt-0.5">{storeUrl(slugPreview)}</div>
                </div>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-bold text-emerald-800">SSL Auto-Provisioned</span>
              </div>

              <button type="submit" disabled={busy || !shop.name || !shop.cityId} className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 px-7 py-3 text-sm font-extrabold text-slate-950 shadow-md disabled:opacity-50 transition">
                {busy ? "Launching Storefront…" : "🚀 Launch Storefront & Enter Seller Studio"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
