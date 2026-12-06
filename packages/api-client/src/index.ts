/**
 * Placeholder client. From Step 4 onward this package is REGENERATED from the
 * NestJS OpenAPI spec on every API build (CI fails if stale — spec/11 §4).
 * Hand-written fetch helpers below cover Step 1's health check only.
 */

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken?: () => string | undefined;
  refreshAccessToken?: () => Promise<string | undefined>;
}

/** A storefront owned by the authenticated seller (M05/M06). */
export interface OwnedShop {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  cityId: string;
  cityName: string;
  citySlug: string;
  host: string;
  sslStatus: string;
  logoMediaId: string | null;
  bannerMediaId: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  listingCount: number;
  createdAt: string;
  openedAt: string | null;
  settings: {
    deliveryMode: string;
    returnPolicyText: string | null;
    minOrderPaise: number;
    openingHours: unknown;
    theme: unknown;
    locale: string;
  } | null;
}

/** Seller Studio overview (GET /sellers/me). */
export interface SellerOverview {
  user: { id: string; name: string; email: string | null; phone: string; roles: string[] } | null;
  seller: {
    id: string; legalName: string; displayName: string; businessType: string;
    pan: string; gstin: string | null; status: string;
    kycSubmittedAt: string | null; approvedAt: string | null; createdAt: string;
  } | null;
  shops: Array<{
    id: string; name: string; slug: string; description: string | null; status: string;
    cityId: string; cityName: string; citySlug: string; host: string;
    logoMediaId: string | null; bannerMediaId: string | null;
    logoUrl: string | null; bannerUrl: string | null;
    listingCount: number; orderCount: number; revenuePaise: number;
  }>;
  cities: Array<{ id: string; name: string; slug: string; stateName: string; stateCode: string }>;
  stats: { revenuePaise: number; activeListings: number; totalListings: number; pendingOrders: number; totalOrders: number };
}
/** Admin console seller row (GET /admin/sellers). */
export interface AdminSellerRow {
  id: string;
  legalName: string;
  displayName: string;
  businessType: string;
  pan: string;
  gstin: string | null;
  status: string;
  kycSubmittedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string | null; phone: string; status: string };
  shops: Array<{ id: string; name: string; slug: string; status: string; cityName: string; listingCount: number }>;
}

/** Admin console customer row (GET /admin/customers). */
export interface AdminCustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  status: string;
  locale: string;
  createdAt: string;
  roles: string[];
  orderCount: number;
  addressCount: number;
}

export function createApiClient({ baseUrl, getAccessToken, refreshAccessToken }: ApiClientOptions) {
  async function request<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
    const headers = new Headers(init?.headers);
    const token = getAccessToken?.();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (init?.body) headers.set("Content-Type", "application/json");
    const res = await fetch(`${baseUrl}/v1${path}`, { ...init, headers });
    if (res.status === 401 && !retried && refreshAccessToken && !path.startsWith("/auth/")) {
      const freshToken = await refreshAccessToken().catch(() => undefined);
      if (freshToken) {
        return request<T>(path, init, true);
      }
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as
        | {
            message?: string | string[];
            error?: string | { code?: string; message?: string; traceId?: string };
          }
        | null;
      const errObj = typeof body?.error === "object" && body?.error !== null ? body.error : undefined;
      const code = errObj?.code ?? (typeof body?.error === "string" ? body.error : undefined);
      const msg =
        errObj?.message ??
        (Array.isArray(body?.message) ? body.message.join(", ") : body?.message) ??
        (typeof body?.error === "string" ? body.error : undefined);
      throw new ApiError(res.status, code, msg, errObj?.traceId);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
  const post = <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined });
  const patch = <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined });
  const del = <T>(path: string) => request<T>(path, { method: "DELETE" });

  return {
    health: () => request<{ status: "ok"; service: string; time: string }>("/health"),

    // --- M07 catalog (public reads) ---
    categories: () =>
      request<
        Array<{
          id: string;
          parentId: string | null;
          name: string;
          slug: string;
          pathText: string;
          attributeSchema?: Array<{ key: string; type: string; values?: string[]; required?: boolean }> | null;
        }>
      >("/categories"),
    product: (id: string) =>
      request<{
        id: string; name: string; slug: string; description: string | null; gtin: string | null;
        attributes: unknown; status: string;
        brand: { name: string; slug: string } | null;
        category: { id: string; name: string; slug: string };
        variants: Array<{ id: string; sku: string | null; attributes: unknown }>;
      }>(`/products/${id}`),

    // --- M08 listings (public reads) ---
    offers: (productId: string, variantId: string, cityId?: string) =>
      request<Array<{ listingVariantId: string; listingId: string; shopId: string; pricePaise: number; mrpPaise: number }>>(
        `/products/${productId}/offers?variantId=${encodeURIComponent(variantId)}${cityId ? `&cityId=${cityId}` : ""}`,
      ),
    shopCatalogue: (shopId: string) =>
      request<Array<{ listingId: string; productId: string; title: string; slug: string; imageUrl: string | null; pricePaise: number | null; mrpPaise: number | null }>>(
        `/shops/${shopId}/catalogue`,
      ),

    // --- M05/M06 storefront resolution ---
    resolveStorefront: (slug: string) =>
      request<{ id: string; slug: string; cityId: string; status: string; name: string }>(
        `/storefront/resolve?slug=${encodeURIComponent(slug)}`,
      ),
    resolveTenant: (host: string) =>
      request<{ shopId: string; slug: string; cityId: string }>(
        `/internal/resolve-tenant?host=${encodeURIComponent(host)}`,
      ),

    // --- M01 auth ---
    requestOtp: (phone: string) => post<{ resendIn: number }>("/auth/otp/request", { phone }),
    verifyOtp: (phone: string, otp: string, name?: string) =>
      post<{ accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } }>("/auth/otp/verify", { phone, otp, name }),
    register: (dto: { email: string; phone: string; password: string; name?: string }) =>
      post<{ accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } }>("/auth/register", dto),
    registerSellerAccount: (dto: {
      name: string;
      email: string;
      phone: string;
      password: string;
      legalName: string;
      displayName?: string;
      businessType?: string;
      pan: string;
      gstin?: string;
      autoApproveDev?: boolean;
    }) =>
      post<{
        sellerId: string;
        sellerStatus: string;
        tokens: { accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } };
      }>("/auth/seller-register", dto),
    loginEmail: (dto: { email: string; password: string }) =>
      post<{ accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } }>("/auth/login", dto),
    requestPasswordReset: (email: string) =>
      post<{ ok: boolean; message: string; resetToken?: string; devCode?: string }>("/auth/password-reset/request", { email }),
    confirmPasswordReset: (dto: { email: string; codeOrToken: string; newPassword: string }) =>
      post<{ accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } }>("/auth/password-reset/confirm", dto),
    logout: (family: string) => post<void>("/auth/logout", { family }),
    me: () => request<{ id: string; phone: string; name: string; roles: Array<{ role: { name: string }; cityId: string | null; shopId: string | null }> }>("/me"),

    // --- M04/M05 seller onboarding + Seller Studio ---
    cities: () =>
      request<Array<{ id: string; name: string; slug: string; stateName: string; stateCode: string }>>("/cities"),
    sellerMe: () => request<SellerOverview>("/sellers/me"),
    registerSeller: (dto: { legalName: string; displayName: string; businessType: string; pan: string; gstin?: string; autoApproveDev?: boolean }) =>
      post<{ sellerId: string; tokens?: { accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } } }>("/sellers/register", dto),
    submitKyc: () =>
      post<{ status: string; tokens?: { accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } } }>("/sellers/me/submit-kyc"),
    devApproveSeller: () =>
      post<{ sellerId: string; status: string; tokens?: { accessToken: string; refreshToken: string; family: string; user: { id: string; name: string; roles: string[] } } }>("/sellers/me/dev-approve"),
    createShop: (dto: { sellerId?: string; cityId: string; name: string; description?: string }) =>
      post<{ shopId: string; slug: string; host: string }>("/shops", dto),
    updateSellerProfile: (dto: { legalName?: string; displayName?: string; businessType?: string; gstin?: string | null }) =>
      patch<SellerOverview>("/sellers/me", dto),
    myShops: () => request<OwnedShop[]>("/shops/mine"),
    getShop: (shopId: string) => request<OwnedShop>(`/shops/${shopId}`),
    updateShop: (
      shopId: string,
      dto: { name?: string; description?: string | null; logoMediaId?: string | null; bannerMediaId?: string | null; status?: "ACTIVE" | "SUSPENDED" },
    ) => patch<OwnedShop>(`/shops/${shopId}`, dto),
    updateShopSettings: (
      shopId: string,
      dto: { deliveryMode?: "SELF" | "PLATFORM" | "BOTH"; returnPolicyText?: string | null; minOrderPaise?: number; openingHours?: unknown; theme?: unknown; locale?: "EN" | "HI" },
    ) => patch<OwnedShop>(`/shops/${shopId}/settings`, dto),
    sellerListings: (shopId?: string) =>
      request<Array<{
        listingId: string; shopId: string; shopName: string; shopSlug: string;
        productId: string; title: string; productSlug: string; gtin: string | null;
        imageUrl: string | null;
        categoryId: string; categoryName: string; status: string; listedAt: string | null;
        listingVariantId: string | null; variantId: string | null; sellerSku: string;
        mrpPaise: number; pricePaise: number; stockOnHand: number; stockReserved: number;
      }>>(`/sellers/me/listings${shopId ? `?shopId=${encodeURIComponent(shopId)}` : ""}`),
    updateSellerListing: (listingId: string, dto: { pricePaise?: number; mrpPaise?: number; stockOnHand?: number; status?: "ACTIVE" | "PAUSED"; imageUrl?: string }) =>
      patch<{ ok: boolean }>(`/sellers/me/listings/${listingId}`, dto),
    uploadImageBase64: (dto: { mime: string; dataBase64: string; filename?: string; shopId?: string; kind?: string }) =>
      post<{ mediaId: string; url: string; mime: string; sizeBytes: number }>("/media/upload-base64", dto),
    sellerOrders: (shopId?: string) =>
      request<Array<{
        id: string; sellerOrderNo: string; orderId: string; orderNo: string;
        shopId: string; shopName: string; status: string;
        itemsTotalPaise: number; deliveryFeePaise: number; taxTotalPaise: number; sellerNetPaise: number;
        createdAt: string; placedAt: string | null; acceptedAt: string | null; deliveredAt: string | null;
        addressSnapshot: unknown;
        items: Array<{ id: string; name: string; sku: string; quantity: number; unitPricePaise: number; lineTotalPaise: number }>;
      }>>(`/sellers/me/orders${shopId ? `?shopId=${encodeURIComponent(shopId)}` : ""}`),
    sellerOrderAction: (sellerOrderId: string, action: "accept" | "reject" | "preparing" | "ready" | "dispatch", reason?: string) =>
      post<{ status: string; parentStatus: string }>(`/seller-orders/${sellerOrderId}/${action}`, reason ? { reason } : {}),

    // --- M07/M08 seller catalog + listing ---
    createProduct: (dto: { categoryId: string; name: string; description?: string; gtin?: string; attributes?: Record<string, unknown>; variant?: { sku?: string; attributes?: Record<string, unknown> } }) =>
      post<{ productId: string; matched: string; variantId: string }>("/catalog/products", dto),
    createListingDraft: (shopId: string, dto: { productId: string; titleOverride?: string; variants: Array<{ variantId: string; sellerSku: string; mrpPaise: number; pricePaise: number; taxRateBp?: number }> }) =>
      post<{ listingId: string }>(`/shops/${shopId}/listings/draft`, dto),
    publishListing: (listingId: string, imageCount = 1, initialStock = 25) =>
      post<{ status: string }>(`/listings/${listingId}/publish`, { imageCount, initialStock }),

    // --- M11 search ---
    search: (q: string, params: Record<string, string> = {}) => {
      const qs = new URLSearchParams({ q, ...params }).toString();
      return request<Array<{ productId: string; name: string; shopId: string; listingVariantId: string; pricePaise: number; mrpPaise: number; inStock: boolean; relevance: number; imageUrl: string | null }>>(`/search?${qs}`);
    },
    suggest: (q: string) => request<string[]>(`/search/suggest?q=${encodeURIComponent(q)}`),

    // --- M12 cart ---
    getCart: () => request<{ cartId: string | null; items: Array<{ id: string; listingVariantId: string; shopId: string; quantity: number; addedPricePaise: number; currentPricePaise: number | null; drift: boolean; unavailable: boolean }>; itemsTotalPaise: number; hasDrift: boolean }>("/cart"),
    addToCart: (dto: { cityId: string; listingVariantId: string; listingId: string; shopId: string; quantity: number }) =>
      post<{ cartId: string }>("/cart/items", dto),
    updateCartItem: (id: string, quantity: number) => patch<{ ok: boolean }>(`/cart/items/${id}`, { quantity }),
    removeCartItem: (id: string) => del<{ ok: boolean }>(`/cart/items/${id}`),

    // --- M13 checkout ---
    quote: (dto: { deliveryFeePaiseByShop?: Record<string, number>; discountPaise?: number } = {}) =>
      post<{ shopGroups: Array<{ shopId: string; itemsTotalPaise: number; deliveryFeePaise: number }>; itemsTotalPaise: number; deliveryTotalPaise: number; taxTotalPaise: number; discountPaise: number; grandTotalPaise: number }>("/checkout/quote", dto),
    placeOrder: (dto: { cityId: string; addressSnapshot: Record<string, unknown>; deliveryFeePaiseByShop?: Record<string, number> }) =>
      post<{ orderId: string; orderNo: string; sellerOrderCount: number; grandTotalPaise: number }>("/orders", dto),

    // --- M14 orders ---
    myOrders: () => request<Array<{ id: string; orderNo: string; status: string; grandTotalPaise: number; createdAt: string }>>("/orders"),
    orderDetail: (id: string) => request<{ id: string; orderNo: string; status: string; grandTotalPaise: number; itemsTotalPaise: number; deliveryTotalPaise: number; addressSnapshot: unknown; sellerOrders: Array<{ id: string; shopId: string; status: string; itemsTotalPaise: number }>; items: Array<{ nameSnapshot: string; quantity: number; unitPricePaise: number; lineTotalPaise: number }> }>(`/orders/${id}`),
// --- M24 admin console (SUPER_ADMIN / CITY_ADMIN) ---
    adminOverview: () =>
      request<{
        totalSellers: number;
        pendingKyc: number;
        totalShops: number;
        activeShops: number;
        totalCustomers: number;
        totalOrders: number;
        totalRiders: number;
        gmvPaise: number;
      }>("/admin/overview"),
    adminSellers: (params: { q?: string; status?: string; cityId?: string; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.q) qs.set("q", params.q);
      if (params.status) qs.set("status", params.status);
      if (params.cityId) qs.set("cityId", params.cityId);
      if (params.limit) qs.set("limit", String(params.limit));
      const s = qs.toString();
      return request<AdminSellerRow[]>(`/admin/sellers${s ? `?${s}` : ""}`);
    },
    adminSeller: (id: string) => request<unknown>(`/admin/sellers/${id}`),
    adminApproveSeller: (id: string) => post<{ status: string }>(`/admin/sellers/${id}/approve`),
    adminRejectSeller: (id: string, reason: string) => post<{ status: string }>(`/admin/sellers/${id}/reject`, { reason }),
    adminSuspendSeller: (id: string, reason: string) => post<{ status: string }>(`/admin/sellers/${id}/suspend`, { reason }),
    adminShopAction: (id: string, action: "approve" | "suspend" | "reject" | "delete", reason?: string, confirmName?: string) =>
      post<{ ok: boolean; status: string }>(`/admin/shops/${id}/${action}`, { reason, confirmName }),
    adminCustomers: (params: { q?: string; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.q) qs.set("q", params.q);
      if (params.limit) qs.set("limit", String(params.limit));
      const s = qs.toString();
      return request<AdminCustomerRow[]>(`/admin/customers${s ? `?${s}` : ""}`);
    },
    adminCustomer: (id: string) => request<unknown>(`/admin/customers/${id}`),
    adminSetCustomerStatus: (id: string, status: "ACTIVE" | "BLOCKED", reason?: string) =>
      post<{ id: string; status: string }>(`/admin/customers/${id}/status`, { status, reason }),
    adminShops: (params: { q?: string; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.q) qs.set("q", params.q);
      if (params.limit) qs.set("limit", String(params.limit));
      const s = qs.toString();
      return request<Array<{ id: string; name: string; slug: string; status: string; cityName: string; sellerName: string; sellerStatus: string; host: string; sslStatus: string; listingCount: number; createdAt: string }>>(
        `/admin/shops${s ? `?${s}` : ""}`,
      );
    },
    adminKycQueue: () =>
      request<Array<{ id: string; legalName: string; displayName: string; kycSubmittedAt: string | null }>>("/admin/kyc-queue"),
    adminSettlements: () => request<Array<unknown>>("/admin/settlements"),
    adminAuditLog: (params: { entityType?: string; entityId?: string; actorUserId?: string; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.entityType) qs.set("entityType", params.entityType);
      if (params.entityId) qs.set("entityId", params.entityId);
      if (params.actorUserId) qs.set("actorUserId", params.actorUserId);
      if (params.limit) qs.set("limit", String(params.limit));
      const s = qs.toString();
      return request<Array<unknown>>(`/admin/audit-log${s ? `?${s}` : ""}`);
    },
  };
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code?: string,
    message?: string,
    public traceId?: string
  ) {
    super(message ?? `API error ${status}`);
    this.name = "ApiError";
  }
}
