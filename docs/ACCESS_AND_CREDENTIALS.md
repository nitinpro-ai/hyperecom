# 🌐 ApnaCee — Site Access & Demo Credentials Guide

> **Quick Reference:** Everything you need to open the live ApnaCee web portals, log in with pre-seeded demo accounts, register a new seller account, reset a password, or access backend services on the LAN cluster (`192.168.2.107`).
>
> *Prerequisite:* Ensure corporate VPN (e.g., SAP VPN) is **OFF** when accessing `192.168.2.x` LAN addresses.

---

## 1. Live Application URLs (Cluster NodePorts @ `192.168.2.107`)

| Application / Service | URL | Purpose |
|---|---|---|
| **Seller Studio Portal** | **http://192.168.2.107:30281** | Merchant console: seller signup, PAN/GST KYC, storefront creation, product & photo upload, stock & order fulfillment |
| **Seller Login / Password Reset** | **http://192.168.2.107:30281/seller/login** | Sign in, 1-Click Demo Seller Login, Phone OTP login, and Forgot Password recovery |
| **Seller Registration & KYC** | **http://192.168.2.107:30281/seller/register** | 3 continuous steps: account → business KYC → mandatory storefront (auto subdomain) |
| **Customer Marketplace (Web)** | **http://192.168.2.107:30280** | City-first customer storefront, product search, multi-seller price comparison, cart & checkout |
| **Customer Login** | **http://192.168.2.107:30280/login** | Customer sign-in & signup |
| **Admin Console** | **http://192.168.2.107:30282** | Platform ops: Overview, Sellers (approve/reject/suspend), Customers (block/activate), KYC Queue, Storefronts |
| **Backend REST API (Health)** | **http://192.168.2.107:30400/v1/health** | NestJS modular monolith API (`/v1/*`) |
| **Jenkins CI/CD Dashboard** | **http://192.168.2.107:32080/job/apnacity/** | Automated build, lint, typecheck, 240+ unit/integration tests, and Kubernetes rollout |

### Public URLs (Cloudflare tunnel — works from anywhere, no VPN needed)

| Application / Service | URL | Notes |
|---|---|---|
| **Marketplace (customer web)** | **https://apnacee.rudicooli.com** | Apex marketplace |
| **Any shop storefront** | **https://`{slug}`.rudicooli.com** | Wildcard `*.rudicooli.com` → web; host-based routing via `apps/web/src/middleware.ts` (e.g. https://demo-store.rudicooli.com) |
| **Admin Console** | **https://admin.rudicooli.com** | Public admin login (also on LAN `:30282`) |
| **Seller Studio Portal** | **https://seller.rudicooli.com/seller/** | basePath `/seller` (e.g. `/seller/sell`, `/seller/login`, `/seller/register`) |
| **REST API** | **https://api.rudicooli.com/v1/** | e.g. `/v1/health` |

> **SSL note:** Cloudflare Universal SSL covers `rudicooli.com` + `*.rudicooli.com` only. Hosts like `x.apnacee.rudicooli.com` (two labels deep) fail TLS unless ACM is enabled — so storefronts use **`{slug}.rudicooli.com`** (in production on `apnacee.com` they would be `{slug}.apnacee.com`, set via `ROOT_DOMAIN` / `NEXT_PUBLIC_STORE_ROOT_DOMAIN`).

---

## 2. Demo User, Seller & Admin Credentials

All three demo accounts are pre-seeded in PostgreSQL (`infrastructure/seed-demo-accounts.ts`) and ready for immediate login. Password for **all three** is `<retrieve privately from homelab/hypercom-cred>`.

### A. Demo Seller Account (Seller Studio Portal)
- **Portal URL:** http://192.168.2.107:30281/seller/login
- **Email / Username:** `demo_seller@apnacity.dev`
- **Password:** `<retrieve privately from homelab/hypercom-cred>`
- **Mobile Phone:** `+919000000002`
- **Assigned Roles:** `CUSTOMER`, `SELLER_OWNER`
- **KYC Status:** `APPROVED` (PAN: `ABCDE1234F`)
- **Pre-configured Storefront:** `Demo Store` (`demo-store.rudicooli.com`, City: **Bijnor**, Status: `ACTIVE`)
- **Quick Login Tip:** On `http://192.168.2.107:30281/seller/login`, click the **"⚡ 1-Click Demo Seller Login"** button to sign in immediately without typing credentials.

### B. Demo Customer Account (Customer Marketplace)
- **Portal URL:** http://192.168.2.107:30280/login
- **Email / Username:** `demo_customer@apnacity.dev`
- **Password:** `<retrieve privately from homelab/hypercom-cred>`
- **Mobile Phone:** `+919000000001`
- **Assigned Roles:** `CUSTOMER`

### C. Demo Admin Account (Admin Console) 🛡️
- **Public portal:** https://admin.rudicooli.com
- **LAN portal:** http://192.168.2.107:30282
- **Email / Username:** `admin@apnacee.dev`
- **Password:** `<retrieve privately from homelab/hypercom-cred>`
- **Assigned Roles:** `SUPER_ADMIN` (global)
- **What you can do:** view platform KPIs, manage **all sellers** (approve/reject/suspend KYC), manage **all customers** (block/activate), review the **KYC queue**, browse **all storefronts**.
- **Note:** if the admin account is missing (e.g. after a fresh DB), re-run the seed — see §4.

---

## 3. Step-by-Step User Workflows

### Workflow 1: Register a Brand-New Seller (3 continuous steps, mandatory storefront)
1. Open **http://192.168.2.107:30281/seller/register** (or click **"✨ New Seller"** / **"Complete Seller Registration →"** on `/login`).
2. **Step 1 — Account:** Enter Owner Name, Business Email, Mobile (`+91...` or 10-digit number), and Password (min 8 chars; use **Show/Hide** to verify).
3. **Step 2 — Business & KYC:**
   - Enter **Legal Entity Name** and **Public Display Name**.
   - Select **Business Constitution** (`INDIVIDUAL`, `PROPRIETORSHIP`, `PARTNERSHIP`, `LLP`, `PVT_LTD`).
   - Enter a 10-character **PAN** (or click **"Generate valid PAN"** to auto-fill a valid unique PAN like `ABCDE1234F`).
   - Keep **⚡ Instant Dev KYC Approval** checked.
   - Click **"Complete KYC & Continue →"**.
4. **Step 3 — Create Your Online Shop:** shop name (pre-filled from your display name — editable), operating city, optional tagline. Your storefront **subdomain** (`your-shop.rudicooli.com`) is generated automatically; HTTPS uses the existing Cloudflare wildcard certificate.
5. Click **"🚀 Launch Storefront & Enter Seller Studio"** — you land on the Seller Studio dashboard with your storefront URL, **Add Your First Product**, **Preview My Shop**, and **Manage Shop**.

### Workflow 2: Access the Admin Console
1. Open **http://192.168.2.107:30282** and sign in with `admin@apnacee.dev` / `<retrieve privately from homelab/hypercom-cred>`.
2. Use the sidebar: **Overview** (KPIs + GMV), **Sellers** (search by name/email/PAN, filter by status, approve/reject/suspend), **Customers** (search + block/activate), **KYC Queue** (one-click approve), **Storefronts** (all shops + subdomains).
3. Destructive actions (reject / suspend / block) require a reason — enforced and written to the audit log.

### Workflow 3: Password Recovery (Forgot Password)
1. Open **http://192.168.2.107:30281/seller/login** and click **"Forgot password?"** above the password field.
2. Enter your registered seller email and click **"Send Recovery Code →"**.
3. In the dev environment, the 6-digit recovery code is auto-filled for convenience. Enter your new password (min 8 chars) and click **"Reset Password & Sign In →"**.

### Workflow 4: Publish a Product with Photos & Live Stock
1. Sign in to **http://192.168.2.107:30281** and click **"+ Add Product"** (`http://192.168.2.107:30281/seller/products/new`).
2. Select your **Storefront** and **Marketplace Category**.
3. Under **📸 Product Pictures**, either:
   - Click **"📤 Upload Photo from Device"** to upload a JPG/PNG/WebP image from your computer or phone,
   - Paste an image URL and click **"+ Add URL"**, or
   - Click any of the **Quick sample photos** (`🥫 Grocery`, `🍬 Sweets`, `📱 Electronics`, `👗 Fashion`, `🏠 Home`).
4. Set **MRP (₹)**, **Selling Price (₹)**, and **Initial Stock** (e.g., `25`), then click **"🚀 Publish Product Live Now"**.

---

## 4. Infrastructure & Database Access (Dev Cluster)

| Component | Endpoint / Connection | Credentials / Notes |
|---|---|---|
| **PostgreSQL 16 + PostGIS** | `192.168.2.107:30432` (DB: `apnacity`) | Credentials: retrieve privately from `homelab/hypercom-cred` (`postgresql://<user>:<password>@192.168.2.107:30432/apnacity`) |
| **Redis** | `redis.apnacity.svc.cluster.local:6379` | In-cluster service |
| **Kubernetes Cluster** | `192.168.2.107` (namespace `apnacity`, node `ubuntu`) | Kubeconfig: `~/work/homelab/kubeconfig/apnacee.yaml` (context `microk8s`) |
| **SSH to cluster VM** | `ssh ubuntu@192.168.2.107` | Credentials in `~/work/homelab/cred.MD` (Ubuntu Test Machine) — never print in chat |
| **Re-seed Demo Accounts** | Run from `/Users/D073341/work/hyperecom` | `DATABASE_URL=postgresql://<user>:<password>@192.168.2.107:30432/apnacity pnpm --filter @apnacity/db exec tsx ../../infrastructure/seed-demo-accounts.ts` |

## Safety and status

Demo admin credentials above are development-only and publicly known. Rotate
before real operations. See [HANDOFF](HANDOFF.md) for authorization/data limits
and [LIVE-STATUS](LIVE-STATUS.md) for exact deployment/test evidence. Product
image navigation and admin store-action fixes are under active deployment;
never infer completion from a previous screenshot or script banner.
