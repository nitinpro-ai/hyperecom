import {
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AdminService } from "./admin.service";
import { JwtAuthGuard, Roles, RolesGuard, CurrentUser } from "../auth/auth.guard";
import type { AccessClaims } from "../auth/auth.crypto";

/**
 * M24 — Admin Ops HTTP surface (admin console).
 * Every route requires a valid JWT and an admin role (SUPER_ADMIN global,
 * CITY_ADMIN city-scoped). Privileged/destructive actions are audited inside
 * AdminService (an unaudited change is impossible — AuditService throws).
 */
@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("SUPER_ADMIN")
export class AdminController {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}

  @Get("overview")
  overview() {
    return this.admin.overview();
  }

  // ---- sellers ----

  @Get("sellers")
  listSellers(
    @Query("q") q: string,
    @Query("status") status?: string,
    @Query("cityId") cityId?: string,
    @Query("limit") limit?: string,
  ) {
    return this.admin.listSellers({ q, status, cityId, limit: limit ? Number(limit) : undefined });
  }

  @Get("sellers/:id")
  async getSeller(@Param("id") id: string) {
    const seller = await this.admin.getSeller(id);
    if (!seller) throw new HttpException("seller not found", 404);
    return seller;
  }

  @Post("sellers/:id/approve")
  approveSeller(@Param("id") id: string, @CurrentUser() user: AccessClaims) {
    return this.admin.approveSeller(id, user.sub);
  }

  @Post("sellers/:id/reject")
  rejectSeller(@Param("id") id: string, @Body() dto: { reason?: string }, @CurrentUser() user: AccessClaims) {
    if (!dto.reason?.trim()) throw new HttpException("reason is required", 400);
    return this.admin.rejectSeller(id, user.sub, dto.reason);
  }

  @Post("sellers/:id/suspend")
  suspendSeller(@Param("id") id: string, @Body() dto: { reason?: string }, @CurrentUser() user: AccessClaims) {
    if (!dto.reason?.trim()) throw new HttpException("reason is required", 400);
    return this.admin.suspendSeller(id, user.sub, dto.reason);
  }

  // ---- customers ----

  @Get("customers")
  listCustomers(@Query("q") q: string, @Query("limit") limit?: string) {
    return this.admin.listCustomers({ q, limit: limit ? Number(limit) : undefined });
  }

  @Get("customers/:id")
  async getCustomer(@Param("id") id: string) {
    const customer = await this.admin.getCustomer(id);
    if (!customer.user) throw new HttpException("customer not found", 404);
    return customer;
  }

  @Post("customers/:id/status")
  setCustomerStatus(
    @Param("id") id: string,
    @Body() dto: { status?: "ACTIVE" | "BLOCKED"; reason?: string },
    @CurrentUser() user: AccessClaims,
  ) {
    if (dto.status !== "ACTIVE" && dto.status !== "BLOCKED") {
      throw new HttpException("status must be ACTIVE or BLOCKED", 400);
    }
    if (dto.status === "BLOCKED" && !dto.reason?.trim()) {
      throw new HttpException("reason is required to block a customer", 400);
    }
    return this.admin.setCustomerStatus(id, dto.status, user.sub, dto.reason);
  }

  // ---- storefronts / ops ----

  @Get("shops")
  listShops(@Query("q") q: string, @Query("limit") limit?: string) {
    return this.admin.listShops({ q, limit: limit ? Number(limit) : undefined });
  }

  @Post("shops/:id/:action")
  shopAction(@Param("id") id: string, @Param("action") action: string,
    @Body() dto: { reason?: string; confirmName?: string }, @CurrentUser() user: AccessClaims) {
    if (action !== "approve" && action !== "suspend" && action !== "reject" && action !== "delete") {
      throw new HttpException("Unknown store action", 400);
    }
    return this.admin.shopAction(id, user.sub, action, dto.reason, dto.confirmName);
  }

  @Get("kyc-queue")
  kycQueue() {
    return this.admin.kycQueue();
  }

  @Get("settlements")
  settlementQueue() {
    return this.admin.settlementQueue();
  }

  @Get("audit-log")
  auditLog(
    @Query("entityType") entityType?: string,
    @Query("entityId") entityId?: string,
    @Query("actorUserId") actorUserId?: string,
    @Query("limit") limit?: string,
  ) {
    return this.admin.auditSearch({ entityType, entityId, actorUserId, limit: limit ? Number(limit) : undefined });
  }
}
