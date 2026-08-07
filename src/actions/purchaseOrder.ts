"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";

export async function createPurchaseOrder(data: {
  supplierId: string;
  expectedDeliveryDate?: Date;
  items: { productId: string; quantity: number; unitCost: number }[];
}) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    if (data.items.length === 0) {
      return { success: false, error: "Purchase order must have at least one item" };
    }

    const supplier = await prisma.supplier.findFirst({
      where: { id: data.supplierId, organizationId: orgId },
    });

    if (!supplier) {
      return { success: false, error: "Supplier not found" };
    }

    const po = await prisma.purchaseOrder.create({
      data: {
        organizationId: orgId,
        supplierId: data.supplierId,
        status: "DRAFT",
        expectedDeliveryDate: data.expectedDeliveryDate,
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitCost: item.unitCost,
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

    const itemDetails = po.items
      .map((item) => `${item.product.name} (x${item.quantity})`)
      .join(", ");

    await logActivity(
      "Created purchase order",
      `Draft PO created for supplier ${supplier.name}. Items: ${itemDetails}`
    );

    revalidatePath("/inventory");
    return { success: true, purchaseOrder: po };
  } catch (error: any) {
    console.error("Error creating purchase order:", error);
    return { success: false, error: error.message || "Failed to create purchase order" };
  }
}

export async function sendPurchaseOrder(id: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const existing = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { supplier: true },
    });

    if (!existing || existing.organizationId !== orgId) {
      return { success: false, error: "Purchase order not found" };
    }

    if (existing.status !== "DRAFT") {
      return { success: false, error: "Only draft purchase orders can be sent" };
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: { status: "SENT" },
    });

    await logActivity(
      "Sent purchase order",
      `Sent PO (ID: ${existing.id.slice(0, 8)}) to supplier ${existing.supplier.name}`
    );

    revalidatePath("/inventory");
    return { success: true, purchaseOrder: updated };
  } catch (error: any) {
    console.error("Error sending purchase order:", error);
    return { success: false, error: error.message || "Failed to send purchase order" };
  }
}

export async function cancelPurchaseOrder(id: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const existing = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { supplier: true },
    });

    if (!existing || existing.organizationId !== orgId) {
      return { success: false, error: "Purchase order not found" };
    }

    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      return { success: false, error: "Cannot cancel a completed or already cancelled purchase order" };
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    await logActivity(
      "Cancelled purchase order",
      `Cancelled PO (ID: ${existing.id.slice(0, 8)}) for supplier ${existing.supplier.name}`
    );

    revalidatePath("/inventory");
    return { success: true, purchaseOrder: updated };
  } catch (error: any) {
    console.error("Error cancelling purchase order:", error);
    return { success: false, error: error.message || "Failed to cancel purchase order" };
  }
}

export async function receiveGoods(data: {
  purchaseOrderId: string;
  locationId: string;
  notes?: string;
  items: { productId: string; quantityReceived: number }[];
}) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;
    const userId = user.id;

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: data.purchaseOrderId },
      include: { 
        items: true, 
        goodsReceipts: { include: { items: true } }, 
        supplier: true 
      },
    });

    if (!po || po.organizationId !== orgId) {
      return { success: false, error: "Purchase order not found" };
    }

    if (po.status !== "SENT" && po.status !== "PARTIALLY_RECEIVED") {
      return { success: false, error: "Goods can only be received against sent or partially received purchase orders" };
    }

    // Verify location belongs to organization
    const location = await prisma.inventoryLocation.findUnique({
      where: { id: data.locationId },
    });
    if (!location || location.organizationId !== orgId) {
      return { success: false, error: "Invalid inventory location" };
    }

    // Start a transaction to ensure atomic receipt and inventory updates
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Goods Receipt
      const receipt = await tx.goodsReceipt.create({
        data: {
          purchaseOrderId: po.id,
          receivedById: userId,
          notes: data.notes,
          items: {
            create: data.items.map((item) => ({
              productId: item.productId,
              quantityReceived: item.quantityReceived,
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

      // 2. Adjust inventory quantities
      for (const item of data.items) {
        if (item.quantityReceived <= 0) continue;

        const existingInv = await tx.inventoryItem.findFirst({
          where: {
            productId: item.productId,
            locationId: data.locationId,
          },
        });

        if (existingInv) {
          await tx.inventoryItem.update({
            where: { id: existingInv.id },
            data: { quantity: { increment: item.quantityReceived } },
          });
        } else {
          await tx.inventoryItem.create({
            data: {
              productId: item.productId,
              locationId: data.locationId,
              quantity: item.quantityReceived,
            },
          });
        }
      }

      // 3. Re-calculate PO status
      const orderedQtyMap = new Map<string, number>();
      po.items.forEach((item) => {
        orderedQtyMap.set(item.productId, (orderedQtyMap.get(item.productId) || 0) + item.quantity);
      });

      const receivedQtyMap = new Map<string, number>();
      po.goodsReceipts.forEach((gr) => {
        gr.items.forEach((gri) => {
          receivedQtyMap.set(gri.productId, (receivedQtyMap.get(gri.productId) || 0) + gri.quantityReceived);
        });
      });
      data.items.forEach((item) => {
        receivedQtyMap.set(item.productId, (receivedQtyMap.get(item.productId) || 0) + item.quantityReceived);
      });

      let allCompleted = true;
      let anyReceived = false;

      for (const [productId, orderedQty] of orderedQtyMap.entries()) {
        const receivedQty = receivedQtyMap.get(productId) || 0;
        if (receivedQty < orderedQty) {
          allCompleted = false;
        }
        if (receivedQty > 0) {
          anyReceived = true;
        }
      }

      const nextStatus = allCompleted
        ? "COMPLETED"
        : anyReceived
        ? "PARTIALLY_RECEIVED"
        : "SENT";

      const updatedPo = await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: nextStatus },
      });

      // Log receipt audit details in transaction
      const itemsList = receipt.items
        .map((ri) => `${ri.product.name} (x${ri.quantityReceived})`)
        .join(", ");
      await logActivity(
        "Received goods against PO",
        `Received at ${location.name} for PO-${po.id.slice(0, 8)}. Items: ${itemsList}`,
        tx
      );

      return { receipt, updatedPo };
    });

    revalidatePath("/inventory");
    return { success: true, receipt: result.receipt, purchaseOrder: result.updatedPo };
  } catch (error: any) {
    console.error("Error receiving goods:", error);
    return { success: false, error: error.message || "Failed to receive goods" };
  }
}

export async function getPurchaseOrders() {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const pos = await prisma.purchaseOrder.findMany({
      where: { organizationId: orgId },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
          },
        },
        goodsReceipts: {
          include: {
            items: true,
            receivedBy: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, purchaseOrders: pos };
  } catch (error: any) {
    console.error("Error fetching purchase orders:", error);
    return { success: false, error: error.message || "Failed to fetch purchase orders" };
  }
}
