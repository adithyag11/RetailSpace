"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function createCoupon(data: {
  code: string;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  minOrderValue?: number;
  pointsCost?: number;
  expiresAt?: Date;
}) {
  try {
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;
    const uppercaseCode = data.code.toUpperCase().trim();

    // Check duplication
    const duplicate = await prisma.rewardCoupon.findFirst({
      where: { organizationId: orgId, code: uppercaseCode },
    });

    if (duplicate) {
      return { success: false, error: "A coupon with this code already exists." };
    }

    const coupon = await prisma.rewardCoupon.create({
      data: {
        organizationId: orgId,
        code: uppercaseCode,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderValue: data.minOrderValue || 0,
        pointsCost: data.pointsCost || 0,
        expiresAt: data.expiresAt || null,
        isActive: true,
      },
    });

    await logActivity(
      "Created reward coupon",
      `Created coupon "${uppercaseCode}" (${data.discountType === "PERCENTAGE" ? `${data.discountValue}%` : `$${data.discountValue}`} discount)`
    );

    revalidatePath("/customers");
    revalidatePath("/sales");
    return { success: true, coupon };
  } catch (error: any) {
    console.error("Error creating coupon:", error);
    return { success: false, error: error.message || "Failed to create reward coupon" };
  }
}

export async function getCoupons() {
  try {
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;
    
    const coupons = await prisma.rewardCoupon.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, coupons };
  } catch (error: any) {
    console.error("Error fetching coupons:", error);
    return { success: false, error: error.message || "Failed to fetch coupons list" };
  }
}

export async function validateCoupon(code: string, cartTotal: number) {
  try {
    // Open to any authenticated user during checkout
    const session = await getServerSession(authOptions);
    if (!session?.user?.organizationId) {
      return { success: false, error: "Authentication required" };
    }
    const orgId = session.user.organizationId;
    const uppercaseCode = code.toUpperCase().trim();

    const coupon = await prisma.rewardCoupon.findFirst({
      where: {
        organizationId: orgId,
        code: uppercaseCode,
        isActive: true,
      },
    });

    if (!coupon) {
      return { success: false, error: "Invalid or inactive coupon code." };
    }

    // Check expiration
    if (coupon.expiresAt && new Date() > new Date(coupon.expiresAt)) {
      return { success: false, error: "This coupon code has expired." };
    }

    // Check minimum spend
    if (cartTotal < coupon.minOrderValue) {
      return { 
        success: false, 
        error: `Minimum order value of $${coupon.minOrderValue.toFixed(2)} required for this coupon.` 
      };
    }

    // Calculate discount amount
    let discountAmount = 0;
    if (coupon.discountType === "PERCENTAGE") {
      discountAmount = (cartTotal * coupon.discountValue) / 100;
    } else {
      discountAmount = coupon.discountValue;
    }

    // Cap discount to cart total
    discountAmount = parseFloat(Math.min(cartTotal, discountAmount).toFixed(2));

    return {
      success: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
      },
    };
  } catch (error: any) {
    console.error("Error validating coupon:", error);
    return { success: false, error: "Error occurred during coupon validation." };
  }
}
