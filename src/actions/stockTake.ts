"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";

export async function getActiveStockCountSession(locationId: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    
    const activeSession = await prisma.stockCountSession.findFirst({
      where: {
        organizationId: user.organizationId,
        locationId,
        status: "ACTIVE",
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        location: true,
        createdBy: true,
      },
    });

    return { success: true, session: activeSession };
  } catch (error: any) {
    console.error("Error fetching active session:", error);
    return { success: false, error: error.message || "Failed to load active count session" };
  }
}

export async function startStockCountSession(locationId: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;
    const userId = user.id;

    // Check for existing ACTIVE session
    const existing = await prisma.stockCountSession.findFirst({
      where: {
        organizationId: orgId,
        locationId,
        status: "ACTIVE",
      },
    });

    if (existing) {
      return { success: false, error: "There is already an active stock take session for this location." };
    }

    const location = await prisma.inventoryLocation.findFirst({
      where: { id: locationId, organizationId: orgId },
    });

    if (!location) {
      return { success: false, error: "Location not found" };
    }

    // Fetch all products to pre-populate the session items
    const products = await prisma.product.findMany({
      where: { organizationId: orgId },
      include: {
        inventoryItems: {
          where: { locationId },
        },
      },
    });

    // Create session in transaction
    const session = await prisma.$transaction(async (tx) => {
      const newSession = await tx.stockCountSession.create({
        data: {
          organizationId: orgId,
          locationId,
          status: "ACTIVE",
          createdById: userId,
        },
      });

      // Pre-create items
      const itemsData = products.map((product) => {
        const invQty = product.inventoryItems[0]?.quantity || 0;
        return {
          sessionId: newSession.id,
          productId: product.id,
          expectedQuantity: invQty,
          actualQuantity: invQty, // Default to expected, user edits variances
          variance: 0,
        };
      });

      if (itemsData.length > 0) {
        await tx.stockCountItem.createMany({
          data: itemsData,
        });
      }

      return newSession;
    });

    await logActivity(
      "Started stock count session",
      `Initiated stock count audit session (ID: ${session.id.slice(0, 8)}) for location ${location.name}`
    );

    revalidatePath("/inventory");
    return { success: true, sessionId: session.id };
  } catch (error: any) {
    console.error("Error starting stock count session:", error);
    return { success: false, error: error.message || "Failed to start stock take session" };
  }
}

export async function updateStockCountItems(
  sessionId: string,
  items: { productId: string; actualQuantity: number }[]
) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    
    // Verify session
    const session = await prisma.stockCountSession.findUnique({
      where: { id: sessionId },
      include: { items: true },
    });

    if (!session || session.organizationId !== user.organizationId) {
      return { success: false, error: "Session not found" };
    }

    if (session.status !== "ACTIVE") {
      return { success: false, error: "Cannot update completed or abandoned session" };
    }

    // Process updates in transaction
    await prisma.$transaction(
      items.map((item) => {
        const matchedItem = session.items.find((i) => i.productId === item.productId);
        const expected = matchedItem ? matchedItem.expectedQuantity : 0;
        const variance = item.actualQuantity - expected;

        return prisma.stockCountItem.updateMany({
          where: {
            sessionId,
            productId: item.productId,
          },
          data: {
            actualQuantity: item.actualQuantity,
            variance,
          },
        });
      })
    );

    return { success: true };
  } catch (error: any) {
    console.error("Error updating stock count items:", error);
    return { success: false, error: error.message || "Failed to save stock counts" };
  }
}

export async function completeStockCountSession(
  sessionId: string,
  finalItems: { productId: string; actualQuantity: number }[]
) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    
    const session = await prisma.stockCountSession.findUnique({
      where: { id: sessionId },
      include: { items: true },
    });

    if (!session || session.organizationId !== user.organizationId) {
      return { success: false, error: "Session not found" };
    }

    if (session.status !== "ACTIVE") {
      return { success: false, error: "Session is not active" };
    }

    await prisma.$transaction(async (tx) => {
      // 1. Update all items with final quantities and variances
      let totalVariance = 0;
      const activityParts: string[] = [];

      for (const item of finalItems) {
        const sessionItem = session.items.find((i) => i.productId === item.productId);
        const expected = sessionItem ? sessionItem.expectedQuantity : 0;
        const variance = item.actualQuantity - expected;
        totalVariance += Math.abs(variance);

        // Update the item
        await tx.stockCountItem.updateMany({
          where: {
            sessionId,
            productId: item.productId,
          },
          data: {
            actualQuantity: item.actualQuantity,
            variance,
          },
        });

        // Get product name for activity log
        if (variance !== 0) {
          const prod = await tx.product.findUnique({ where: { id: item.productId } });
          if (prod) {
            activityParts.push(`${prod.name} (${variance > 0 ? "+" : ""}${variance})`);
          }
        }

        // 2. Adjust physical InventoryItem quantities to match the actual counts
        const existingInv = await tx.inventoryItem.findFirst({
          where: {
            productId: item.productId,
            locationId: session.locationId,
          },
        });

        if (existingInv) {
          await tx.inventoryItem.update({
            where: { id: existingInv.id },
            data: { quantity: item.actualQuantity },
          });
        } else {
          await tx.inventoryItem.create({
            data: {
              productId: item.productId,
              locationId: session.locationId,
              quantity: item.actualQuantity,
            },
          });
        }
      }

      // 3. Mark session COMPLETED
      await tx.stockCountSession.update({
        where: { id: sessionId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
        },
      });

      // 4. Log the activity using transaction client
      const loc = await tx.inventoryLocation.findUnique({ where: { id: session.locationId } });
      const locName = loc ? loc.name : "Location";
      
      const actionMsg = `Completed inventory audit for ${locName}`;
      const detailsMsg = activityParts.length > 0 
        ? `Stock adjusted. Variances: ${activityParts.join(", ")}`
        : "Audit completed with zero variance.";

      await logActivity(actionMsg, detailsMsg, tx);
    });

    revalidatePath("/inventory");
    return { success: true };
  } catch (error: any) {
    console.error("Error completing stock count session:", error);
    return { success: false, error: error.message || "Failed to complete audit session" };
  }
}

export async function abandonStockCountSession(sessionId: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    
    const session = await prisma.stockCountSession.findUnique({
      where: { id: sessionId },
      include: { location: true },
    });

    if (!session || session.organizationId !== user.organizationId) {
      return { success: false, error: "Session not found" };
    }

    if (session.status !== "ACTIVE") {
      return { success: false, error: "Only active sessions can be abandoned" };
    }

    await prisma.stockCountSession.update({
      where: { id: sessionId },
      data: {
        status: "ABANDONED",
        completedAt: new Date(),
      },
    });

    await logActivity(
      "Abandoned stock count session",
      `Abandoned active stock take audit session (ID: ${session.id.slice(0, 8)}) for location ${session.location.name}`
    );

    revalidatePath("/inventory");
    return { success: true };
  } catch (error: any) {
    console.error("Error abandoning session:", error);
    return { success: false, error: error.message || "Failed to cancel session" };
  }
}

export async function getStockCountSessions() {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    
    const sessions = await prisma.stockCountSession.findMany({
      where: { organizationId: user.organizationId },
      include: {
        location: true,
        createdBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, sessions };
  } catch (error: any) {
    console.error("Error fetching stock sessions:", error);
    return { success: false, error: error.message || "Failed to fetch stock sessions" };
  }
}
