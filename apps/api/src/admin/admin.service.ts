import { Injectable, Inject, HttpException } from "@nestjs/common";
import type { Prisma } from "@apnacity/db";
import { prisma } from "@apnacity/db";
import { AuditService } from "../audit/audit.service";
import { SellersService } from "../sellers/sellers.service";
import { FinanceService } from "../finance/finance.service";
import { CatalogService } from "../catalog/catalog.service";
import { nextStatus, type SellerStatus, type KycAction } from "../sellers/sellers.core";

const APPROVAL_SLA_H = 24;
const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? "rudicooli.com";

/**
 * M24 — Admin Ops. Orchestration over existing modules: approval queues
 * (KYC/shops/riders), product merge queue, settlement two-person release, config.
 * EVERY privileged action writes an audit_logs row (M26) in the same transaction —
 * an unaudited admin action is impossible (AuditService throws → rollback).
 */
@Injectable()
export class AdminService {
  constructor(
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(SellersService) private readonly sellers: SellersService,
    @Inject(FinanceService) private readonly finance: FinanceService,
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  // ---- approval queues (reads) ----
  async kycQueue() {
    return prisma.seller.findMany({
      where: { status: "KYC_PENDING" },
      orderBy: { kycSubmittedAt: "asc" },
      select: { id: true, legalName: true, displayName: true, kycSubmittedAt: true },
    });
  }

  async riderKycQueue() {
    return prisma.deliveryPartner.findMany({
      where: { kycStatus: "PENDING" },
      select: { id: true, userId: true, cityId: true, vehicle: true },
    });
  }

  async mergeQueue() {
    return prisma.matchGroup.findMany({
      where: { status: "OPEN" },
      orderBy: { similarity: "desc" },
      select: { id: true, canonicalProductId: true, similarity: true },
    });
  }

  async settlementQueue() {
    return prisma.settlement.findMany({
      where: { status: "PENDING" },
      select: { id: true, sellerId: true, netPaise: true, approvedBy: true, statementNo: true },
    });
  }

  /** Items breaching the 24h approval SLA (KYC submitted longer ago than SLA). */
  async slaBreaches(now = new Date()) {
    const cutoff = new Date(now.getTime() - APPROVAL_SLA_H * 3600e3);
    return prisma.seller.count({ where: { status: "KYC_PENDING", kycSubmittedAt: { lt: cutoff } } });
  }

  // ---- privileged actions (all audited) ----

  /** State changes, public visibility and audit commit together. */
  private async sellerAction(sellerId: string, adminUserId: string,
    action: "approve" | "reject" | "suspend", reason?: string) {
    if (action !== "approve" && !reason?.trim()) {
      throw new HttpException('AUDIT_REFUSED: a reason is required', 400);
    }
    return prisma.$transaction(async (tx) => {
      const seller = await tx.seller.findUnique({ where: { id: sellerId } });
      if (!seller) throw new HttpException("SELLER_NOT_FOUND", 404);
      let status = seller.status as SellerStatus;
      const steps: KycAction[] = action === "approve"
        ? status === "SUSPENDED" ? ["REINSTATE"]
          : status === "DRAFT" ? ["SUBMIT", "APPROVE"]
          : status === "REJECTED" ? ["RESUBMIT", "APPROVE"] : ["APPROVE"]
        : action === "reject" ? ["REJECT"] : ["SUSPEND"];
      for (const step of steps) {
        const to = nextStatus(status, step);
        if (!to) throw new HttpException(`Cannot ${action} a seller in ${seller.status} status`, 409);
        status = to;
      }
      const changed = await tx.seller.updateMany({
        where: { id: sellerId, status: seller.status },
        data: { status, ...(status === "APPROVED"
          ? { approvedAt: new Date(), approvedBy: adminUserId,
              kycSubmittedAt: seller.kycSubmittedAt ?? new Date() } : {}) },
      });
      if (changed.count !== 1) throw new HttpException("Seller changed; refresh and retry", 409);
      if (status === "APPROVED") {
        const role = await tx.role.upsert({ where: { name: "SELLER_OWNER" },
          create: { name: "SELLER_OWNER" }, update: {} });
        await tx.userRole.upsert({ where: { userId_roleId: { userId: seller.userId, roleId: role.id } },
          create: { userId: seller.userId, roleId: role.id }, update: {} });
        // Never silently reopen a separately suspended or deleted shop.
        await tx.shop.updateMany({ where: { sellerId, status: "PENDING" },
          data: { status: "ACTIVE", openedAt: new Date() } });
      } else {
        const shops = await tx.shop.findMany({ where: { sellerId }, select: { id: true } });
        await tx.sellerListing.updateMany({ where: { shopId: { in: shops.map(s => s.id) }, status: "ACTIVE" },
          data: { status: "PAUSED" } });
      }
      await this.audit.record(tx, {
        actorUserId: adminUserId, actorRole: "SUPER_ADMIN",
        action: action === "approve" ? "SELLER_KYC_APPROVE" : action === "reject" ? "SELLER_KYC_REJECT" : "SELLER_SUSPEND",
        entityType: "seller", entityId: sellerId, before: { status: seller.status },
        after: { status }, reason,
      });
      await tx.outboxEvent.create({ data: { aggregateType: "seller", aggregateId: sellerId,
        eventType: status === "APPROVED" ? "kyc.approved.v1" : "seller.updated.v1",
        payload: { sellerId, status } } });
      return { ok: true as const, status };
    });
  }

  approveSeller(sellerId: string, adminUserId: string) {
    return this.sellerAction(sellerId, adminUserId, "approve");
  }
  rejectSeller(sellerId: string, adminUserId: string, reason: string) {
    return this.sellerAction(sellerId, adminUserId, "reject", reason);
  }
  suspendSeller(sellerId: string, adminUserId: string, reason: string) {
    return this.sellerAction(sellerId, adminUserId, "suspend", reason);
  }

  /** Delete is a permanent public closure, not a destructive order-history purge. */
  async shopAction(shopId: string, adminUserId: string,
    action: "approve" | "suspend" | "reject" | "delete", reason?: string, confirmName?: string) {
    if (action !== "approve" && !reason?.trim()) throw new HttpException("A reason is required", 400);
    return prisma.$transaction(async tx => {
      const shop = await tx.shop.findUnique({ where: { id: shopId }, include: { seller: true } });
      if (!shop) throw new HttpException("SHOP_NOT_FOUND", 404);
      if (shop.status === "CLOSED") throw new HttpException("Closed stores cannot be reopened", 409);
      if (action === "delete" && confirmName !== shop.name) throw new HttpException("Type the exact store name to confirm deletion", 400);
      if (action === "approve" && shop.seller.status !== "APPROVED") throw new HttpException("Approve the seller before opening this store", 409);
      const status = action === "approve" ? "ACTIVE" : action === "suspend" ? "SUSPENDED" : "CLOSED";
      const changed = await tx.shop.updateMany({ where: { id: shopId, status: shop.status },
        data: { status, ...(status === "ACTIVE" ? { openedAt: new Date(), closedAt: null }
          : status === "CLOSED" ? { closedAt: new Date() } : {}) } });
      if (changed.count !== 1) throw new HttpException("Store changed; refresh and retry", 409);
      if (status !== "ACTIVE") await tx.sellerListing.updateMany({
        where: { shopId, status: "ACTIVE" }, data: { status: "PAUSED" } });
      await this.audit.record(tx, { actorUserId: adminUserId, actorRole: "SUPER_ADMIN",
        action: `SHOP_${action.toUpperCase()}`, entityType: "shop", entityId: shopId, shopId,
        before: { status: shop.status }, after: { status }, reason });
      await tx.outboxEvent.create({ data: { aggregateType: "shop", aggregateId: shopId,
        eventType: "shop.updated.v1", payload: { shopId, status, action } } });
      return { ok: true as const, status };
    });
  }

  async approveRiderKyc(partnerId: string, adminUserId: string) {
    await prisma.$transaction(async (tx) => {
      await tx.deliveryPartner.update({ where: { id: partnerId }, data: { kycStatus: "APPROVED" } });
      await this.audit.record(tx, {
        actorUserId: adminUserId, actorRole: "ADMIN", action: "RIDER_KYC_APPROVE",
        entityType: "delivery_partner", entityId: partnerId, after: { kycStatus: "APPROVED" },
      });
    });
    return { ok: true };
  }

  /** Two-person settlement release — delegates to FinanceService (also audited here). */
  async releaseSettlement(settlementId: string, adminUserId: string) {
    const r = await this.finance.releaseSettlement(settlementId, adminUserId);
    await prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actorUserId: adminUserId, actorRole: "ADMIN", action: "SETTLEMENT_RELEASE_APPROVE",
        entityType: "settlement", entityId: settlementId, after: { result: r },
      }),
    );
    return r;
  }

  /** Merge a product match group (catalog) — audited. */
  async mergeProducts(matchGroupId: string, canonicalProductId: string, adminUserId: string, reason: string) {
    const r = await this.catalog.mergeGroup(matchGroupId, canonicalProductId, adminUserId);
    if (r.ok) {
      await prisma.$transaction((tx) =>
        this.audit.record(tx, {
          actorUserId: adminUserId, actorRole: "ADMIN", action: "PRODUCT_MERGE",
          entityType: "match_group", entityId: matchGroupId, after: { canonicalProductId, mergedCount: r.mergedCount }, reason,
        }),
      );
    }
    return r;
  }

  /** Set/override a commission rate (config) — audited. */
  async setCommission(input: { cityId?: string; categoryId?: string; shopId?: string; rateBp: number }, adminUserId: string) {
    const c = await prisma.$transaction(async (tx) => {
      const created = await tx.commission.create({
        data: { cityId: input.cityId ?? null, categoryId: input.categoryId ?? null, shopId: input.shopId ?? null, rateBp: input.rateBp, validFrom: new Date() },
      });
      await this.audit.record(tx, {
        actorUserId: adminUserId, actorRole: "ADMIN", action: "COMMISSION_SET",
        entityType: "commission", entityId: created.id, after: input,
      });
      return created;
    });
    return { commissionId: c.id };
  }

  /** Audit-log search (admin console). */
  async auditSearch(filter: { entityType?: string; entityId?: string; actorUserId?: string; limit?: number }) {
    return this.audit.query(filter);
  }

  // ---- full management lists (admin console) ----

  async listSellers(filter: { q?: string; status?: string; cityId?: string; limit?: number } = {}) {
    const limit = Math.min(Math.max(filter.limit ?? 50, 1), 200);
    const q = filter.q?.trim();
    const where: Prisma.SellerWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.cityId ? { shops: { some: { cityId: filter.cityId } } } : {}),
      ...(q
        ? {
            OR: [
              { legalName: { contains: q, mode: "insensitive" } },
              { displayName: { contains: q, mode: "insensitive" } },
              { pan: { contains: q.toUpperCase(), mode: "insensitive" } },
              { user: { name: { contains: q, mode: "insensitive" } } },
              { user: { email: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };
    const sellers = await prisma.seller.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, status: true } },
        shops: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            city: { select: { name: true } },
            _count: { select: { listings: true } },
          },
        },
      },
    });
    return sellers.map((s) => ({
      id: s.id,
      legalName: s.legalName,
      displayName: s.displayName,
      businessType: s.businessType,
      pan: s.pan,
      gstin: s.gstin,
      status: s.status,
      kycSubmittedAt: s.kycSubmittedAt,
      approvedAt: s.approvedAt,
      createdAt: s.createdAt,
      user: s.user,
      shops: s.shops.map((sh) => ({
        id: sh.id,
        name: sh.name,
        slug: sh.slug,
        status: sh.status,
        cityName: sh.city.name,
        listingCount: sh._count.listings,
      })),
    }));
  }

  async getSeller(sellerId: string) {
    return prisma.seller.findUnique({
      where: { id: sellerId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true } },
        kycDocuments: { select: { id: true, docType: true, status: true, note: true } },
        shops: {
          include: {
            city: { select: { name: true } },
            domain: { select: { host: true, sslStatus: true } },
            _count: { select: { listings: true } },
          },
        },
      },
    });
  }
/** Customers = platform users with no Seller record (buyers). */
  async listCustomers(filter: { q?: string; limit?: number } = {}) {
    const limit = Math.min(Math.max(filter.limit ?? 50, 1), 200);
    const q = filter.q?.trim();
    const where: Prisma.UserWhereInput = {
      seller: null,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
            ],
          }
        : {}),
    };
    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { roles: { select: { role: { select: { name: true } } } } },
    });
    const ids = users.map((u) => u.id);
    const [orderCounts, addressCounts] = await Promise.all([
      ids.length ? prisma.order.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _count: { _all: true } }) : [],
      ids.length ? prisma.address.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _count: { _all: true } }) : [],
    ]);
    const orderMap = new Map(orderCounts.map((o) => [o.userId, o._count._all]));
    const addressMap = new Map(addressCounts.map((a) => [a.userId, a._count._all]));
    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      status: u.status,
      locale: u.locale,
      createdAt: u.createdAt,
      roles: u.roles.map((r) => r.role.name),
      orderCount: orderMap.get(u.id) ?? 0,
      addressCount: addressMap.get(u.id) ?? 0,
    }));
  }

  async getCustomer(userId: string) {
    const [user, addresses, orders, orderCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          locale: true,
          createdAt: true,
          lastLoginAt: true,
          roles: { select: { role: { select: { name: true } } } },
          customerProfile: true,
          seller: { select: { id: true, status: true } },
        },
      }),
      prisma.address.findMany({ where: { userId }, orderBy: { isDefault: "desc" } }),
      prisma.order.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, orderNo: true, status: true, grandTotalPaise: true, createdAt: true },
      }),
      prisma.order.count({ where: { userId } }),
    ]);
    const gmvPaise = orders.reduce(
      (sum, o) => (["CANCELLED", "PENDING_PAYMENT"].includes(o.status) ? sum : sum + Number(o.grandTotalPaise)),
      0,
    );
    return {
      user: user
        ? {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            status: user.status,
            locale: user.locale,
            createdAt: user.createdAt,
            lastLoginAt: user.lastLoginAt,
            roles: user.roles.map((r) => r.role.name),
            isSeller: !!user.seller,
            sellerStatus: user.seller?.status ?? null,
            customerProfile: user.customerProfile,
          }
        : null,
      addresses,
      orderCount,
      gmvPaise,
      recentOrders: orders,
    };
  }
/** Block/activate a customer account (audited; BLOCK requires a reason). */
  async setCustomerStatus(
    userId: string,
    status: "ACTIVE" | "BLOCKED",
    adminUserId: string,
    reason?: string,
  ): Promise<{ ok: true; id: string; status: string } | { ok: false; reason: "NOT_FOUND" }> {
    const before = await prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!before) return { ok: false, reason: "NOT_FOUND" };
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({ where: { id: userId }, data: { status } });
      await this.audit.record(tx, {
        actorUserId: adminUserId,
        actorRole: "ADMIN",
        action: status === "BLOCKED" ? "CUSTOMER_BLOCK" : "CUSTOMER_ACTIVATE",
        entityType: "user",
        entityId: userId,
        before,
        after: { status },
        reason,
      });
      return u;
    });
    return { ok: true, id: updated.id, status: updated.status };
  }

  async listShops(filter: { q?: string; limit?: number } = {}) {
    const limit = Math.min(Math.max(filter.limit ?? 50, 1), 150);
    const q = filter.q?.trim();
    const where: Prisma.ShopWhereInput = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q.toLowerCase(), mode: "insensitive" } },
            { seller: { displayName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {};
    const shops = await prisma.shop.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        seller: { select: { displayName: true, status: true } },
        city: { select: { name: true } },
        domain: { select: { host: true, sslStatus: true } },
        _count: { select: { listings: true } },
      },
    });
    return shops.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      status: s.status,
      cityName: s.city.name,
      sellerName: s.seller.displayName,
      sellerStatus: s.seller.status,
      host: s.domain?.host ?? `${s.slug}.${ROOT_DOMAIN}`,
      sslStatus: s.domain?.sslStatus ?? "PENDING",
      listingCount: s._count.listings,
      createdAt: s.createdAt,
    }));
  }

  async overview() {
    const [totalSellers, pendingKyc, totalShops, activeShops, totalCustomers, totalOrders, totalRiders, gmvAgg] =
      await Promise.all([
        prisma.seller.count(),
        prisma.seller.count({ where: { status: "KYC_PENDING" } }),
        prisma.shop.count(),
        prisma.shop.count({ where: { status: "ACTIVE" } }),
        prisma.user.count({ where: { seller: null } }),
        prisma.order.count(),
        prisma.deliveryPartner.count(),
        prisma.order.aggregate({ _sum: { grandTotalPaise: true } }),
      ]);
    return {
      totalSellers,
      pendingKyc,
      totalShops,
      activeShops,
      totalCustomers,
      totalOrders,
      totalRiders,
      gmvPaise: Number(gmvAgg._sum.grandTotalPaise ?? 0),
    };
  }
}
