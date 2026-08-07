"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function getSessionUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId || !session?.user?.id) {
    throw new Error("Unauthorized");
  }
  return session.user;
}

interface SaleItemInput {
  productId: string;
  quantity: number;
}

export async function recordSale(data: {
  locationId: string;
  customerName: string | null;
  items: SaleItemInput[];
  customerId?: string | null;
  redeemPoints?: number;
  couponCode?: string | null;
}) {
  try {
    const user = await getSessionUser();
    const orgId = user.organizationId;
    const userId = user.id;

    if (!data.locationId) {
      return { success: false, error: "Inventory location is required" };
    }

    if (!data.items || data.items.length === 0) {
      return { success: false, error: "Cannot create an empty sale" };
    }

    // 1. Verify location exists and belongs to the user's organization
    const location = await prisma.inventoryLocation.findFirst({
      where: { id: data.locationId, organizationId: orgId }
    });

    if (!location) {
      return { success: false, error: "Selected inventory location not found or unauthorized" };
    }

    // Run everything in a transaction to prevent race conditions or partial updates
    const result = await prisma.$transaction(async (tx) => {
      let subtotalAmount = 0;
      const saleItemsData = [];
      const activityDetailsParts: string[] = [];

      // A. Verify stock and calculate subtotal
      for (const item of data.items) {
        const product = await tx.product.findFirst({
          where: { id: item.productId, organizationId: orgId }
        });

        if (!product) {
          throw new Error(`Product not found or unauthorized: ${item.productId}`);
        }

        const inventoryItem = await tx.inventoryItem.findFirst({
          where: { productId: item.productId, locationId: data.locationId }
        });

        const currentQty = inventoryItem?.quantity ?? 0;

        if (currentQty < item.quantity) {
          throw new Error(`Insufficient stock for ${product.name}. Available: ${currentQty}, Requested: ${item.quantity}`);
        }

        subtotalAmount += product.price * item.quantity;

        saleItemsData.push({
          productId: product.id,
          quantity: item.quantity,
          unitPrice: product.price,
          costPrice: product.costPrice,
        });

        activityDetailsParts.push(`${product.name} (x${item.quantity})`);

        // Deduct inventory
        if (inventoryItem) {
          await tx.inventoryItem.update({
            where: { id: inventoryItem.id },
            data: { quantity: { decrement: item.quantity } }
          });
        } else {
          throw new Error(`Inventory item record missing for ${product.name}`);
        }
      }

      // B. Apply Discounts (Loyalty Points / Coupon)
      let discountAmount = 0;
      let redeemedPoints = data.redeemPoints || 0;

      // Validate customer & loyalty points
      let loyaltyAccount = null;
      if (data.customerId) {
        const customer = await tx.customer.findFirst({
          where: { id: data.customerId, organizationId: orgId },
          include: { loyaltyAccount: true }
        });

        if (!customer) {
          throw new Error("Associated customer profile not found.");
        }
        
        loyaltyAccount = customer.loyaltyAccount;

        // Apply point redemption if requested
        if (redeemedPoints > 0) {
          if (!loyaltyAccount || loyaltyAccount.points < redeemedPoints) {
            throw new Error(`Insufficient loyalty points. Customer balance is ${loyaltyAccount?.points || 0}.`);
          }
          
          const pointsDiscount = redeemedPoints * 0.10; // 1 point = $0.10 discount
          discountAmount += pointsDiscount;
        }

        // Auto-log a visit note for the sale
        await tx.customerVisit.create({
          data: {
            customerId: data.customerId,
            notes: `Purchased items at ${location.name}. Transaction amount: $${subtotalAmount.toFixed(2)}`
          }
        });
      }

      // Apply coupon code if requested
      if (data.couponCode) {
        const coupon = await tx.rewardCoupon.findFirst({
          where: {
            organizationId: orgId,
            code: data.couponCode.toUpperCase().trim(),
            isActive: true
          }
        });

        if (!coupon) {
          throw new Error("Selected coupon code is invalid or inactive.");
        }

        if (coupon.expiresAt && new Date() > new Date(coupon.expiresAt)) {
          throw new Error("Selected coupon has expired.");
        }

        if (subtotalAmount < coupon.minOrderValue) {
          throw new Error(`Minimum order spend of $${coupon.minOrderValue.toFixed(2)} required to apply coupon.`);
        }

        let couponDiscount = 0;
        if (coupon.discountType === "PERCENTAGE") {
          couponDiscount = (subtotalAmount * coupon.discountValue) / 100;
        } else {
          couponDiscount = coupon.discountValue;
        }

        discountAmount += couponDiscount;
      }

      // Calculate final total (including sales tax applied to the discounted subtotal)
      const discountedSubtotal = Math.max(0, subtotalAmount - discountAmount);
      const taxAmount = discountedSubtotal * 0.08; // 8% sales tax
      const finalTotalAmount = parseFloat((discountedSubtotal + taxAmount).toFixed(2));

      // C. Create Sale Record
      const sale = await tx.sale.create({
        data: {
          organizationId: orgId,
          customerName: data.customerName || null,
          customerId: data.customerId || null,
          couponCode: data.couponCode?.toUpperCase().trim() || null,
          totalAmount: finalTotalAmount,
          items: {
            create: saleItemsData
          }
        },
        include: {
          items: {
            include: {
              product: true
            }
          }
        }
      });

      // D. Update Loyalty Point Ledger & Tiers
      if (data.customerId && loyaltyAccount) {
        let currentPoints = loyaltyAccount.points;

        // Deduct redeemed points
        if (redeemedPoints > 0) {
          currentPoints -= redeemedPoints;
          await tx.loyaltyTransaction.create({
            data: {
              loyaltyAccountId: loyaltyAccount.id,
              type: "REDEEMED",
              points: -redeemedPoints,
              description: `Redeemed ${redeemedPoints} points for sale discount`
            }
          });
        }

        // Earn points (1 point per $10 spent on final amount)
        const earnedPoints = Math.floor(finalTotalAmount / 10);
        if (earnedPoints > 0) {
          currentPoints += earnedPoints;
          await tx.loyaltyTransaction.create({
            data: {
              loyaltyAccountId: loyaltyAccount.id,
              type: "EARNED",
              points: earnedPoints,
              description: `Earned points from purchase SALE-${sale.id.slice(0, 8).toUpperCase()}`
            }
          });
        }

        // Calculate and update loyalty tier based on current points
        let tier = "BRONZE";
        if (currentPoints >= 1000) {
          tier = "PLATINUM";
        } else if (currentPoints >= 500) {
          tier = "GOLD";
        } else if (currentPoints >= 100) {
          tier = "SILVER";
        }

        await tx.loyaltyAccount.update({
          where: { id: loyaltyAccount.id },
          data: {
            points: currentPoints,
            tier
          }
        });
      }

      // E. Create Activity Log
      const activityMsg = `Recorded a sale of $${finalTotalAmount.toFixed(2)}`;
      const detailsMsg = `Products: ${activityDetailsParts.join(", ")}${data.customerName ? ` for customer ${data.customerName}` : ""}${discountAmount > 0 ? `. Discount applied: $${discountAmount.toFixed(2)}` : ""}`;
      
      await tx.activityLog.create({
        data: {
          organizationId: orgId,
          userId: userId,
          action: activityMsg,
          details: detailsMsg,
        }
      });

      return sale;
    });

    // Revalidate paths
    revalidatePath("/");
    revalidatePath("/inventory");
    revalidatePath("/sales");
    revalidatePath("/customers");

    return { success: true, sale: result };
  } catch (error: any) {
    console.error("Error in recordSale server action:", error);
    return { success: false, error: error.message || "Failed to record sale" };
  }
}
