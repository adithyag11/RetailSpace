"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";

export async function createTransferRequest(data: {
  fromLocationId: string;
  toLocationId: string;
  items: { productId: string; quantity: number }[];
}) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;
    const userId = user.id;

    if (data.fromLocationId === data.toLocationId) {
      return { success: false, error: "Source and destination locations cannot be the same" };
    }

    if (data.items.length === 0) {
      return { success: false, error: "Transfer request must contain at least one item" };
    }

    // Verify locations belong to organization
    const fromLoc = await prisma.inventoryLocation.findFirst({
      where: { id: data.fromLocationId, organizationId: orgId },
    });
    const toLoc = await prisma.inventoryLocation.findFirst({
      where: { id: data.toLocationId, organizationId: orgId },
    });

    if (!fromLoc || !toLoc) {
      return { success: false, error: "Invalid inventory locations" };
    }

    const transfer = await prisma.transferRequest.create({
      data: {
        organizationId: orgId,
        fromLocationId: data.fromLocationId,
        toLocationId: data.toLocationId,
        status: "REQUESTED",
        requestedById: userId,
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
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

    const itemDetails = transfer.items
      .map((item) => `${item.product.name} (x${item.quantity})`)
      .join(", ");

    await logActivity(
      "Created transfer request",
      `From ${fromLoc.name} to ${toLoc.name}. Items: ${itemDetails}`
    );

    revalidatePath("/inventory");
    return { success: true, transfer };
  } catch (error: any) {
    console.error("Error creating transfer request:", error);
    return { success: false, error: error.message || "Failed to create transfer request" };
  }
}

export async function approveTransferRequest(id: string) {
  try {
    const user = await verifyActionPermission("APPROVE_TRANSFERS");
    const orgId = user.organizationId;
    const userId = user.id;

    const transfer = await prisma.transferRequest.findUnique({
      where: { id },
      include: {
        fromLocation: true,
        toLocation: true,
      },
    });

    if (!transfer || transfer.organizationId !== orgId) {
      return { success: false, error: "Transfer request not found" };
    }

    if (transfer.status !== "REQUESTED") {
      return { success: false, error: "Only requested transfers can be approved" };
    }

    const updated = await prisma.transferRequest.update({
      where: { id },
      data: {
        status: "APPROVED",
        approvedById: userId,
      },
    });

    await logActivity(
      "Approved transfer request",
      `Approved transfer from ${transfer.fromLocation.name} to ${transfer.toLocation.name} (ID: ${transfer.id.slice(0, 8)})`
    );

    revalidatePath("/inventory");
    return { success: true, transfer: updated };
  } catch (error: any) {
    console.error("Error approving transfer request:", error);
    return { success: false, error: error.message || "Failed to approve transfer request" };
  }
}

export async function markTransferInTransit(id: string) {
  try {
    const user = await verifyActionPermission("APPROVE_TRANSFERS");
    const orgId = user.organizationId;

    const transfer = await prisma.transferRequest.findUnique({
      where: { id },
      include: { 
        items: { include: { product: true } },
        fromLocation: true,
        toLocation: true,
      },
    });

    if (!transfer || transfer.organizationId !== orgId) {
      return { success: false, error: "Transfer request not found" };
    }

    if (transfer.status !== "APPROVED") {
      return { success: false, error: "Transfer must be approved before shipping" };
    }

    // Process deduction of stock from the source location transactionally
    const result = await prisma.$transaction(async (tx) => {
      for (const item of transfer.items) {
        const sourceInv = await tx.inventoryItem.findFirst({
          where: {
            productId: item.productId,
            locationId: transfer.fromLocationId,
          },
        });

        if (!sourceInv || sourceInv.quantity < item.quantity) {
          throw new Error(`Insufficient stock for product ${item.product.name} at source location`);
        }

        await tx.inventoryItem.update({
          where: { id: sourceInv.id },
          data: { quantity: { decrement: item.quantity } },
        });
      }

      const updated = await tx.transferRequest.update({
        where: { id },
        data: { status: "IN_TRANSIT" },
      });

      return updated;
    });

    await logActivity(
      "Shipped transfer request",
      `Marked in transit from ${transfer.fromLocation.name} to ${transfer.toLocation.name} (ID: ${transfer.id.slice(0, 8)})`
    );

    revalidatePath("/inventory");
    return { success: true, transfer: result };
  } catch (error: any) {
    console.error("Error marking transfer in transit:", error);
    return { success: false, error: error.message || "Failed to mark transfer in transit" };
  }
}

export async function receiveTransfer(id: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const transfer = await prisma.transferRequest.findUnique({
      where: { id },
      include: { 
        items: true,
        fromLocation: true,
        toLocation: true,
      },
    });

    if (!transfer || transfer.organizationId !== orgId) {
      return { success: false, error: "Transfer request not found" };
    }

    if (transfer.status !== "IN_TRANSIT") {
      return { success: false, error: "Only in-transit transfers can be received" };
    }

    // Process increment of stock at the destination location transactionally
    const result = await prisma.$transaction(async (tx) => {
      for (const item of transfer.items) {
        const destInv = await tx.inventoryItem.findFirst({
          where: {
            productId: item.productId,
            locationId: transfer.toLocationId,
          },
        });

        if (destInv) {
          await tx.inventoryItem.update({
            where: { id: destInv.id },
            data: { quantity: { increment: item.quantity } },
          });
        } else {
          await tx.inventoryItem.create({
            data: {
              productId: item.productId,
              locationId: transfer.toLocationId,
              quantity: item.quantity,
            },
          });
        }
      }

      const updated = await tx.transferRequest.update({
        where: { id },
        data: { status: "RECEIVED" },
      });

      return updated;
    });

    await logActivity(
      "Received transfer request",
      `Inventory received at ${transfer.toLocation.name} from ${transfer.fromLocation.name} (ID: ${transfer.id.slice(0, 8)})`
    );

    revalidatePath("/inventory");
    return { success: true, transfer: result };
  } catch (error: any) {
    console.error("Error receiving transfer:", error);
    return { success: false, error: error.message || "Failed to receive transfer" };
  }
}

export async function cancelTransferRequest(id: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const transfer = await prisma.transferRequest.findUnique({
      where: { id },
      include: {
        fromLocation: true,
        toLocation: true,
      },
    });

    if (!transfer || transfer.organizationId !== orgId) {
      return { success: false, error: "Transfer request not found" };
    }

    if (transfer.status !== "REQUESTED" && transfer.status !== "APPROVED") {
      return { success: false, error: "Cannot cancel a transfer request that is already shipped or received" };
    }

    const updated = await prisma.transferRequest.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    await logActivity(
      "Cancelled transfer request",
      `Cancelled transfer request from ${transfer.fromLocation.name} to ${transfer.toLocation.name} (ID: ${transfer.id.slice(0, 8)})`
    );

    revalidatePath("/inventory");
    return { success: true, transfer: updated };
  } catch (error: any) {
    console.error("Error cancelling transfer request:", error);
    return { success: false, error: error.message || "Failed to cancel transfer request" };
  }
}

export async function getTransferRequests() {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const transfers = await prisma.transferRequest.findMany({
      where: { organizationId: orgId },
      include: {
        fromLocation: true,
        toLocation: true,
        requestedBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, transferRequests: transfers };
  } catch (error: any) {
    console.error("Error fetching transfer requests:", error);
    return { success: false, error: error.message || "Failed to fetch transfer requests" };
  }
}
