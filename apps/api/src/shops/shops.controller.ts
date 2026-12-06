import {
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { prisma } from "@apnacity/db";
import { ShopsService, type UpdateShopInput, type UpdateSettingsInput } from "./shops.service";
import { JwtAuthGuard, CurrentUser } from "../auth/auth.guard";
import type { AccessClaims } from "../auth/auth.crypto";

interface CreateShopDto {
  cityId: string;
  name: string;
  description?: string;
}

/** M05/M06 — shop creation + owner-scoped management + public tenant resolution. */
@Controller()
export class ShopsController {
  constructor(@Inject(ShopsService) private readonly shops: ShopsService) {}

  @Get("cities")
  async cities() {
    const rows = await prisma.city.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, state: { select: { name: true, code: true } } },
    });
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      stateName: c.state.name,
      stateCode: c.state.code,
    }));
  }

  /**
   * Create a storefront. The owning seller is ALWAYS derived from the JWT — a
   * client-supplied sellerId is never trusted (tenant isolation, spec/08).
   */
  @Post("shops")
  @UseGuards(JwtAuthGuard)
  async create(@CurrentUser() user: AccessClaims, @Body() dto: CreateShopDto) {
    const seller = await prisma.seller.findUnique({ where: { userId: user.sub } });
    if (!seller) throw new HttpException("SELLER_NOT_FOUND", 404);
    const r = await this.shops.create({
      sellerId: seller.id,
      cityId: dto.cityId,
      name: dto.name,
      description: dto.description,
    });
    if (!r.ok) {
      const code =
        r.reason === "SELLER_NOT_APPROVED" ? 403 : r.reason === "DUPLICATE_NAME" ? 409 : 404;
      throw new HttpException(r.reason, code);
    }
    return { shopId: r.shopId, slug: r.slug, host: r.host };
  }

  /** All storefronts owned by the authenticated seller. */
  @Get("shops/mine")
  @UseGuards(JwtAuthGuard)
  async mine(@CurrentUser() user: AccessClaims) {
    return this.shops.listOwnedShops(user.sub);
  }

  /** A single owned storefront (403 for another seller's shop). */
  @Get("shops/:id")
  @UseGuards(JwtAuthGuard)
  async getOne(@CurrentUser() user: AccessClaims, @Param("id") id: string) {
    const r = await this.shops.getOwnedShop(user.sub, id);
    if (!r.ok) throw new HttpException(r.reason, r.reason === "FORBIDDEN" ? 403 : 404);
    return r.value;
  }

  /** Update storefront name/description/branding/status — owner only. */
  @Patch("shops/:id")
  @UseGuards(JwtAuthGuard)
  async update(@CurrentUser() user: AccessClaims, @Param("id") id: string, @Body() dto: UpdateShopInput) {
    const r = await this.shops.update(user.sub, id, dto);
    if (!r.ok) {
      const code = r.reason === "FORBIDDEN" ? 403 : r.reason === "DUPLICATE_NAME" ? 409 : 404;
      throw new HttpException(r.reason, code);
    }
    return r.value;
  }

  /** Update storefront settings (delivery, policy, min order, hours, theme). */
  @Patch("shops/:id/settings")
  @UseGuards(JwtAuthGuard)
  async updateSettings(
    @CurrentUser() user: AccessClaims,
    @Param("id") id: string,
    @Body() dto: UpdateSettingsInput,
  ) {
    const r = await this.shops.updateSettings(user.sub, id, dto);
    if (!r.ok) throw new HttpException(r.reason, r.reason === "FORBIDDEN" ? 403 : 404);
    return r.value;
  }

  /** M06 — internal host→tenant resolution (prod: HMAC-signed, Redis 60 s). */
  @Get("internal/resolve-tenant")
  async resolveTenant(@Query("host") host: string) {
    const tenant = await this.shops.resolveTenant(host);
    if (!tenant) throw new HttpException("unknown host", 404);
    return tenant;
  }

  @Get("storefront/resolve")
  async resolveStorefront(@Query("slug") slug: string) {
    const shop = await this.shops.resolveBySlug(slug);
    if (!shop) throw new HttpException("unknown shop", 404);
    return shop;
  }
}
