import { Injectable } from "@nestjs/common";
import { prisma } from "@apnacity/db";
import { allocateSlug, slugify } from "../sellers/sellers.core";

export interface CreateShopInput {
  sellerId: string;
  cityId: string;
  name: string;
  description?: string;
}

export type CreateShopResult =
  | { ok: true; shopId: string; slug: string; host: string }
  | {
      ok: false;
      reason:
        | "SELLER_NOT_FOUND"
        | "SELLER_NOT_APPROVED"
        | "CITY_NOT_FOUND"
        | "DUPLICATE_NAME";
    };

export interface UpdateShopInput {
  name?: string;
  description?: string | null;
  logoMediaId?: string | null;
  bannerMediaId?: string | null;
  status?: "ACTIVE" | "SUSPENDED";
}

export interface UpdateSettingsInput {
  deliveryMode?: "SELF" | "PLATFORM" | "BOTH";
  returnPolicyText?: string | null;
  minOrderPaise?: number;
  openingHours?: unknown;
  theme?: unknown;
  locale?: "EN" | "HI";
}

export type OwnedShopResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "NOT_FOUND" | "FORBIDDEN" };

const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? "rudicooli.com";
const MEDIA_BASE = (process.env.API_BASE_URL ?? "http://192.168.2.107:30400").replace(/\/+$/, "");

/** Resolve a media id to its public raw URL (served by GET /v1/media/raw/:id). */
export function mediaUrl(mediaId: string | null | undefined): string | null {
  return mediaId ? `${MEDIA_BASE}/v1/media/raw/${mediaId}` : null;
}

/**
 * M05 Shops (tenant root) + M06 shop-domains.
 *
 * create() enforces seller ownership + approval, blocks duplicate shop names
 * per (seller, city), allocates a unique slug transactionally (collision → -2),
 * provisions shop + subdomain + settings and emits shop.created.v1 — all in one
 * transaction. Owner-scoped getOwnedShop/update/updateSettings enforce that the
 * acting user owns the shop's seller (tenant isolation, spec/08). suspend()
 * cascades listings → PAUSED (wired with M08) and emits shop.suspended.v1.
 */
@Injectable()
export class ShopsService {
  async create(input: CreateShopInput): Promise<CreateShopResult> {
    const seller = await prisma.seller.findUnique({ where: { id: input.sellerId } });
    if (!seller) return { ok: false, reason: "SELLER_NOT_FOUND" };
    if (seller.status !== "APPROVED") return { ok: false, reason: "SELLER_NOT_APPROVED" };
    const city = await prisma.city.findUnique({ where: { id: input.cityId } });
    if (!city) return { ok: false, reason: "CITY_NOT_FOUND" };

    // Duplicate guard: a seller may run multiple shops (branches), but not two
    // with the same normalised name in the same city.
    const base = slugify(input.name);
    const siblings = await prisma.shop.findMany({
      where: { sellerId: input.sellerId, cityId: input.cityId },
      select: { name: true },
    });
    if (siblings.some((s) => slugify(s.name) === base)) {
      return { ok: false, reason: "DUPLICATE_NAME" };
    }

    return prisma.$transaction(async (tx) => {
      // Transactional slug allocation: check if the base slug is already taken
      // globally (across all sellers). If so, return a clear conflict error so
      // the seller can choose a different name — never silently append -2.
      const rows = await tx.shop.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      });
      const taken = new Set(rows.map((r) => r.slug));
      if (taken.has(base)) {
        return { ok: false as const, reason: "DUPLICATE_NAME" as const };
      }
      const slug = allocateSlug(input.name, taken);
      const host = `${slug}.${ROOT_DOMAIN}`;

      const shop = await tx.shop.create({
        data: {
          sellerId: input.sellerId,
          cityId: input.cityId,
          name: input.name.trim(),
          slug,
          description: input.description?.trim() || null,
          status: "ACTIVE",
          openedAt: new Date(),
        },
      });
      await tx.shopDomain.create({
        data: { shopId: shop.id, host, hostType: "SUBDOMAIN", sslStatus: "PENDING" },
      });
      await tx.shopSettings.create({ data: { shopId: shop.id } });
      await tx.outboxEvent.create({
        data: {
          aggregateType: "shop",
          aggregateId: shop.id,
          eventType: "shop.created.v1",
          payload: { shopId: shop.id, slug, cityId: input.cityId },
        },
      });
      return { ok: true as const, shopId: shop.id, slug, host };
    });
  }

  /** The seller row owned by a user, or null. Central tenant-ownership anchor. */
  private async sellerForUser(userId: string): Promise<{ id: string } | null> {
    return prisma.seller.findUnique({ where: { userId }, select: { id: true } });
  }

  /** All shops owned by a user, newest first, with domain + branding URLs. */
  async listOwnedShops(userId: string) {
    const seller = await this.sellerForUser(userId);
    if (!seller) return [];
    const shops = await prisma.shop.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: "desc" },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        domain: { select: { host: true, hostType: true, sslStatus: true } },
        settings: true,
        _count: { select: { listings: true } },
      },
    });
    return shops.map((s) => this.serializeShop(s));
  }

  /**
   * Fetch a single shop ONLY if the acting user owns its seller. Returns a
   * discriminated result so callers can map FORBIDDEN→403, NOT_FOUND→404 and
   * never leak another tenant's data.
   */
  async getOwnedShop(userId: string, shopId: string): Promise<OwnedShopResult<ReturnType<ShopsService["serializeShop"]>>> {
    const seller = await this.sellerForUser(userId);
    if (!seller) return { ok: false, reason: "FORBIDDEN" };
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        domain: { select: { host: true, hostType: true, sslStatus: true } },
        settings: true,
        _count: { select: { listings: true } },
      },
    });
    if (!shop) return { ok: false, reason: "NOT_FOUND" };
    if (shop.sellerId !== seller.id) return { ok: false, reason: "FORBIDDEN" };
    return { ok: true, value: this.serializeShop(shop) };
  }

  /** Update shop name/description/branding/status — owner only. */
  async update(
    userId: string,
    shopId: string,
    dto: UpdateShopInput,
  ): Promise<OwnedShopResult<ReturnType<ShopsService["serializeShop"]>> | { ok: false; reason: "DUPLICATE_NAME" }> {
    const seller = await this.sellerForUser(userId);
    if (!seller) return { ok: false, reason: "FORBIDDEN" };
    const shop = await prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) return { ok: false, reason: "NOT_FOUND" };
    if (shop.sellerId !== seller.id) return { ok: false, reason: "FORBIDDEN" };

    const data: Record<string, unknown> = {};
    // Admin-closed shops must not be reopened through seller settings.
    if (shop.status === "CLOSED") return { ok: false, reason: "FORBIDDEN" };
    if (dto.status === "ACTIVE" && shop.status !== "ACTIVE") return { ok: false, reason: "FORBIDDEN" };
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (name && slugify(name) !== slugify(shop.name)) {
        const siblings = await prisma.shop.findMany({
          where: { sellerId: seller.id, cityId: shop.cityId, id: { not: shop.id } },
          select: { name: true },
        });
        if (siblings.some((s) => slugify(s.name) === slugify(name))) {
          return { ok: false, reason: "DUPLICATE_NAME" };
        }
      }
      if (name) data.name = name;
    }
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.logoMediaId !== undefined) data.logoMediaId = dto.logoMediaId || null;
    if (dto.bannerMediaId !== undefined) data.bannerMediaId = dto.bannerMediaId || null;
    if (dto.status === "ACTIVE" || dto.status === "SUSPENDED") {
      data.status = dto.status;
      if (dto.status === "ACTIVE" && !shop.openedAt) data.openedAt = new Date();
      if (dto.status === "SUSPENDED") data.closedAt = new Date();
    }

    await prisma.$transaction(async (tx) => {
      await tx.shop.update({ where: { id: shopId }, data });
      await tx.outboxEvent.create({
        data: {
          aggregateType: "shop",
          aggregateId: shopId,
          eventType: "shop.updated.v1",
          payload: { shopId, fields: Object.keys(data) },
        },
      });
    });
    return this.getOwnedShop(userId, shopId);
  }

  /** Update ShopSettings — owner only. Upserts so legacy shops without a row are covered. */
  async updateSettings(
    userId: string,
    shopId: string,
    dto: UpdateSettingsInput,
  ): Promise<OwnedShopResult<ReturnType<ShopsService["serializeShop"]>>> {
    const seller = await this.sellerForUser(userId);
    if (!seller) return { ok: false, reason: "FORBIDDEN" };
    const shop = await prisma.shop.findUnique({ where: { id: shopId }, select: { sellerId: true } });
    if (!shop) return { ok: false, reason: "NOT_FOUND" };
    if (shop.sellerId !== seller.id) return { ok: false, reason: "FORBIDDEN" };

    const data: Record<string, unknown> = {};
    if (dto.deliveryMode) data.deliveryMode = dto.deliveryMode;
    if (dto.returnPolicyText !== undefined) data.returnPolicyText = dto.returnPolicyText?.trim() || null;
    if (dto.minOrderPaise != null && dto.minOrderPaise >= 0) data.minOrderPaise = BigInt(Math.round(dto.minOrderPaise));
    if (dto.openingHours !== undefined) data.openingHours = dto.openingHours as object;
    if (dto.theme !== undefined) data.theme = dto.theme as object;
    if (dto.locale === "EN" || dto.locale === "HI") data.locale = dto.locale;

    await prisma.shopSettings.upsert({
      where: { shopId },
      update: data,
      create: { shopId, ...data },
    });
    return this.getOwnedShop(userId, shopId);
  }

  /** Shared read serialisation: shop + city + domain + settings + branding URLs. */
  private serializeShop(s: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    status: string;
    cityId: string;
    logoMediaId: string | null;
    bannerMediaId: string | null;
    ratingAvg: unknown;
    ratingCount: number;
    createdAt: Date;
    openedAt: Date | null;
    city: { id: string; name: string; slug: string };
    domain: { host: string; hostType: string; sslStatus: string } | null;
    settings: {
      deliveryMode: string;
      returnPolicyText: string | null;
      minOrderPaise: bigint;
      openingHours: unknown;
      theme: unknown;
      locale: string;
    } | null;
    _count?: { listings: number };
  }) {
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      status: s.status,
      cityId: s.cityId,
      cityName: s.city.name,
      citySlug: s.city.slug,
      host: s.domain?.host ?? `${s.slug}.${ROOT_DOMAIN}`,
      sslStatus: s.domain?.sslStatus ?? "PENDING",
      logoMediaId: s.logoMediaId,
      bannerMediaId: s.bannerMediaId,
      logoUrl: mediaUrl(s.logoMediaId),
      bannerUrl: mediaUrl(s.bannerMediaId),
      ratingAvg: Number(s.ratingAvg ?? 0),
      ratingCount: s.ratingCount,
      listingCount: s._count?.listings ?? 0,
      createdAt: s.createdAt,
      openedAt: s.openedAt,
      settings: s.settings
        ? {
            deliveryMode: s.settings.deliveryMode,
            returnPolicyText: s.settings.returnPolicyText,
            minOrderPaise: Number(s.settings.minOrderPaise),
            openingHours: s.settings.openingHours ?? null,
            theme: s.settings.theme ?? null,
            locale: s.settings.locale,
          }
        : null,
    };
  }

  /** Activate a shop (approval cascade target). */
  async activate(shopId: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: shopId },
        data: { status: "ACTIVE", openedAt: new Date() },
      });
      await tx.outboxEvent.create({
        data: {
          aggregateType: "shop",
          aggregateId: shopId,
          eventType: "shop.updated.v1",
          payload: { shopId, status: "ACTIVE" },
        },
      });
    });
  }

  /** Suspend → shop SUSPENDED + cascade listings to PAUSED (M08) + event. */
  async suspend(shopId: string, reason: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.shop.update({ where: { id: shopId }, data: { status: "SUSPENDED" } });
      // Listing cascade lands with M08:
      // await tx.sellerListing.updateMany({ where: { shopId }, data: { status: "PAUSED" } });
      await tx.outboxEvent.create({
        data: {
          aggregateType: "shop",
          aggregateId: shopId,
          eventType: "shop.suspended.v1",
          payload: { shopId, reason },
        },
      });
    });
  }

  /** M06 — resolve a storefront host to its tenant (cache 60 s in prod). */
  async resolveBySlug(slug: string) {
    return prisma.shop.findUnique({
      where: { slug, status: "ACTIVE", seller: { status: "APPROVED" } },
      select: { id: true, slug: true, cityId: true, status: true, name: true },
    });
  }

  async resolveTenant(host: string) {
    const domain = await prisma.shopDomain.findUnique({
      where: { host },
      select: { shopId: true, shop: { select: { slug: true, cityId: true, status: true } } },
    });
    if (!domain) return null;
    return { shopId: domain.shopId, slug: domain.shop.slug, cityId: domain.shop.cityId };
  }
}
