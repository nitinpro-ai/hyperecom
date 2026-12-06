import { describe, expect, it, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  seller: { findUnique: vi.fn(), updateMany: vi.fn() },
  shop: { findUnique: vi.fn(), updateMany: vi.fn(), findMany: vi.fn() },
  sellerListing: { updateMany: vi.fn() },
  role: { upsert: vi.fn() }, userRole: { upsert: vi.fn() },
  outboxEvent: { create: vi.fn() }, $transaction: vi.fn(),
}));
vi.mock("@apnacity/db", () => ({ prisma: db }));
import { AdminService } from "./admin.service";
import type { AuditService } from "../audit/audit.service";
import type { SellersService } from "../sellers/sellers.service";
import type { FinanceService } from "../finance/finance.service";
import type { CatalogService } from "../catalog/catalog.service";

describe("Admin state actions", () => {
  const record = vi.fn();
  const admin = new AdminService({ record } as unknown as AuditService,
    {} as SellersService, {} as FinanceService, {} as CatalogService);
  beforeEach(() => {
    vi.resetAllMocks();
    db.$transaction.mockImplementation(fn => fn(db));
    db.seller.updateMany.mockResolvedValue({ count: 1 });
    db.shop.updateMany.mockResolvedValue({ count: 1 });
    db.shop.findMany.mockResolvedValue([{ id: "shop" }]);
    db.role.upsert.mockResolvedValue({ id: "role" });
  });

  it("approves a draft seller and records audit in the mutation transaction", async () => {
    db.seller.findUnique.mockResolvedValue({ id: "seller", userId: "owner", status: "DRAFT" });
    expect(await admin.approveSeller("seller", "admin")).toMatchObject({ ok: true, status: "APPROVED" });
    expect(record).toHaveBeenCalledWith(db, expect.objectContaining({ action: "SELLER_KYC_APPROVE" }));
  });
  it("reinstates suspended sellers without silently unpausing products", async () => {
    db.seller.findUnique.mockResolvedValue({ userId: "owner", status: "SUSPENDED" });
    expect(await admin.approveSeller("seller", "admin")).toMatchObject({ status: "APPROVED" });
    expect(db.sellerListing.updateMany).not.toHaveBeenCalled();
  });
  it("returns a real conflict for rejecting an approved seller", async () => {
    db.seller.findUnique.mockResolvedValue({ status: "APPROVED" });
    await expect(admin.rejectSeller("seller", "admin", "reason")).rejects.toMatchObject({ status: 409 });
    expect(db.seller.updateMany).not.toHaveBeenCalled();
  });
  it("pauses public listings on suspension", async () => {
    db.seller.findUnique.mockResolvedValue({ status: "APPROVED" });
    await admin.suspendSeller("seller", "admin", "policy");
    expect(db.sellerListing.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "PAUSED" } }));
  });
  it("requires a reason before destructive actions", async () => {
    await expect(admin.suspendSeller("seller", "admin", "")).rejects.toMatchObject({ status: 400 });
    await expect(admin.shopAction("shop", "admin", "delete", "")).rejects.toMatchObject({ status: 400 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it("requires exact confirmation for deletion", async () => {
    db.shop.findUnique.mockResolvedValue({ name: "Shop", status: "ACTIVE", seller: { status: "APPROVED" } });
    await expect(admin.shopAction("shop", "admin", "delete", "reason", "wrong")).rejects.toMatchObject({ status: 400 });
    expect(db.shop.updateMany).not.toHaveBeenCalled();
  });
  it("soft-deletes and audits stores without deleting historical records", async () => {
    db.shop.findUnique.mockResolvedValue({ name: "Shop", status: "ACTIVE", seller: { status: "APPROVED" } });
    expect(await admin.shopAction("shop", "admin", "delete", "reason", "Shop")).toMatchObject({ status: "CLOSED" });
    expect(db.shop.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "CLOSED" }) }));
    expect(record).toHaveBeenCalledWith(db, expect.objectContaining({ action: "SHOP_DELETE", reason: "reason" }));
    expect(db.sellerListing.updateMany).toHaveBeenCalled();
  });
  it("refuses reopening closed stores and unapproved seller stores", async () => {
    db.shop.findUnique.mockResolvedValue({ status: "CLOSED", seller: { status: "APPROVED" } });
    await expect(admin.shopAction("shop", "admin", "approve")).rejects.toMatchObject({ status: 409 });
    db.shop.findUnique.mockResolvedValue({ status: "SUSPENDED", seller: { status: "SUSPENDED" } });
    await expect(admin.shopAction("shop", "admin", "approve")).rejects.toMatchObject({ status: 409 });
  });
});
