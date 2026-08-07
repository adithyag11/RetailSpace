"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";

export async function createProduct(data: {
  sku: string;
  name: string;
  category: string;
  price: number;
  minStockThreshold: number;
}) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;
    
    const product = await prisma.product.create({
      data: {
        organizationId: orgId,
        sku: data.sku,
        name: data.name,
        category: data.category,
        price: data.price,
        minStockThreshold: data.minStockThreshold,
      },
    });

    revalidatePath("/inventory");
    return { success: true, product };
  } catch (error: any) {
    console.error("Error creating product:", error);
    return { success: false, error: error.message || "Failed to create product" };
  }
}

export async function updateProduct(id: string, data: {
  price?: number;
  minStockThreshold?: number;
}) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (existing?.organizationId !== orgId) return { success: false, error: "Unauthorized" };

    const product = await prisma.product.update({
      where: { id },
      data,
    });
    revalidatePath("/inventory");
    return { success: true, product };
  } catch (error: any) {
    console.error("Error updating product:", error);
    return { success: false, error: error.message || "Failed to update product" };
  }
}

export async function deleteProduct(id: string) {
  try {
    const user = await verifyActionPermission("MANAGE_INVENTORY");
    const orgId = user.organizationId;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (existing?.organizationId !== orgId) return { success: false, error: "Unauthorized" };

    // Need to delete related inventory items first to avoid foreign key constraint errors
    await prisma.$transaction([
      prisma.inventoryItem.deleteMany({ where: { productId: id } }),
      prisma.product.delete({ where: { id } }),
    ]);
    revalidatePath("/inventory");
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting product:", error);
    return { success: false, error: error.message || "Failed to delete product" };
  }
}
