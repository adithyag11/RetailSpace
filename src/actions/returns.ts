"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";

export async function createReturn(data: {
  saleId: string;
  refundAmount: number;
  reason?: string;
  locationId?: string; // location to restock items into
  items: { productId: string; quantity: number; restoreToInventory: boolean }[];
}) {
  try {
    const user = await verifyActionPermission("PROCESS_REFUNDS");
    const orgId = user.organizationId;

    if (data.items.length === 0) {
      return { success: false, error: "Must return at least one item." };
    }

    // 1. Fetch sale and confirm organization
    const sale = await prisma.sale.findUnique({
      where: { id: data.saleId },
      include: { items: true },
    });

    if (!sale || sale.organizationId !== orgId) {
      return { success: false, error: "Invoice/Sale not found." };
    }

    // Validate restock location if restock is requested
    const needsRestock = data.items.some((i) => i.restoreToInventory);
    if (needsRestock && !data.locationId) {
      return { success: false, error: "Must specify an inventory location to restock items into." };
    }

    if (data.locationId) {
      const loc = await prisma.inventoryLocation.findFirst({
        where: { id: data.locationId, organizationId: orgId },
      });
      if (!loc) {
        return { success: false, error: "Selected inventory location not found or unauthorized." };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      // Create Return
      const newReturn = await tx.return.create({
        data: {
          organizationId: orgId,
          saleId: data.saleId,
          refundAmount: data.refundAmount,
          reason: data.reason || null,
          items: {
            create: data.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              restoredToInventory: item.restoreToInventory,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      // Update inventory if restock enabled
      if (needsRestock && data.locationId) {
        for (const item of data.items) {
          if (!item.restoreToInventory || item.quantity <= 0) continue;

          const existingInv = await tx.inventoryItem.findFirst({
            where: {
              productId: item.productId,
              locationId: data.locationId,
            },
          });

          if (existingInv) {
            await tx.inventoryItem.update({
              where: { id: existingInv.id },
              data: { quantity: { increment: item.quantity } },
            });
          } else {
            await tx.inventoryItem.create({
              data: {
                productId: item.productId,
                locationId: data.locationId,
                quantity: item.quantity,
              },
            });
          }
        }
      }

      // Log activity in transaction
      const activityMsg = `Logged a customer return for sale #${sale.id.slice(0, 8)}`;
      const detailsMsg = `Refund: $${data.refundAmount.toFixed(2)}. Items: ${newReturn.items
        .map((ri) => `${ri.product.name} (x${ri.quantity})`)
        .join(", ")}${needsRestock ? ` restocked to location.` : ""}`;

      await logActivity(activityMsg, detailsMsg, tx);

      return newReturn;
    });

    revalidatePath("/inventory");
    revalidatePath("/sales");
    return { success: true, return: result };
  } catch (error: any) {
    console.error("Error creating return:", error);
    return { success: false, error: error.message || "Failed to process customer return" };
  }
}

export async function getReturns() {
  try {
    const user = await verifyActionPermission("PROCESS_REFUNDS");
    const returnsList = await prisma.return.findMany({
      where: { organizationId: user.organizationId },
      include: {
        sale: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, returns: returnsList };
  } catch (error: any) {
    console.error("Error fetching returns:", error);
    return { success: false, error: error.message || "Failed to fetch return records" };
  }
}

export async function findSaleForReturn(saleId: string) {
  try {
    const user = await verifyActionPermission("PROCESS_REFUNDS");
    const sale = await prisma.sale.findFirst({
      where: { id: saleId, organizationId: user.organizationId },
      include: {
        items: {
          include: { product: true }
        },
        returns: {
          include: {
            items: true
          }
        }
      }
    });
    return { success: true, sale };
  } catch (error: any) {
    console.error("Error finding sale invoice:", error);
    return { success: false, error: error.message || "Failed to find sale invoice" };
  }
}
