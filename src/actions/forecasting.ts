"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function getOrgId() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) throw new Error("Unauthorized");
  return session.user.organizationId;
}

export type ForecastingItem = {
  productId: string;
  sku: string;
  name: string;
  category: string;
  currentStock: number;
  minStockThreshold: number;
  averageDailySales: number;
  daysUntilStockout: number | null; // null represents infinite / no sales
  recommendedReorderQty: number;
  supplierName: string | null;
  supplierId: string | null;
  leadTimeDays: number | null;
};

export async function getForecastingData() {
  try {
    const orgId = await getOrgId();
    
    // Get all products with current stock across all locations and their supplier info
    const products = await prisma.product.findMany({
      where: { organizationId: orgId },
      include: {
        inventoryItems: true,
        purchaseOrderItems: {
          include: {
            purchaseOrder: true,
          },
        },
      },
    });

    // We also need to get the organization's primary suppliers to match them
    const suppliers = await prisma.supplier.findMany({
      where: { organizationId: orgId },
    });

    // Fetch sale items in the last 30 days to calculate velocity
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const saleItems = await prisma.saleItem.findMany({
      where: {
        product: { organizationId: orgId },
        sale: {
          createdAt: { gte: thirtyDaysAgo },
        },
      },
      include: {
        sale: true,
      },
    });

    // Calculate actual active days window (in case the store has fewer than 30 days of sales history)
    const earliestSale = await prisma.sale.findFirst({
      where: {
        organizationId: orgId,
        createdAt: { gte: thirtyDaysAgo },
      },
      orderBy: { createdAt: "asc" },
    });

    let daysWindow = 30;
    if (earliestSale) {
      const diffMs = new Date().getTime() - earliestSale.createdAt.getTime();
      const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      daysWindow = Math.min(30, Math.max(1, diffDays));
    }

    // Map to store sold quantities per product ID
    const productSoldQtyMap = new Map<string, number>();
    saleItems.forEach((item) => {
      productSoldQtyMap.set(
        item.productId,
        (productSoldQtyMap.get(item.productId) || 0) + item.quantity
      );
    });

    // Let's match products to suppliers. To make this simple and robust, we check the most recent PurchaseOrder
    // for each product, or match the category or default to the first supplier if available.
    const forecastingData: ForecastingItem[] = products.map((product) => {
      // 1. Calculate current stock sum
      const currentStock = product.inventoryItems.reduce((acc, curr) => acc + curr.quantity, 0);

      // 2. Calculate average daily sales
      const totalSold = productSoldQtyMap.get(product.id) || 0;
      const averageDailySales = parseFloat((totalSold / daysWindow).toFixed(2));

      // 3. Calculate days until stockout
      let daysUntilStockout: number | null = null;
      if (averageDailySales > 0) {
        daysUntilStockout = Math.max(0, parseFloat((currentStock / averageDailySales).toFixed(1)));
      }

      // 4. Find supplier
      // Look for the last PO for this product to find supplier
      const lastPOItem = product.purchaseOrderItems
        .sort((a, b) => b.purchaseOrder.createdAt.getTime() - a.purchaseOrder.createdAt.getTime())[0];
      
      let matchedSupplier = suppliers.find((s) => s.id === lastPOItem?.purchaseOrder.supplierId);
      
      // Fallback: match by name/category heuristic or just use the first supplier
      if (!matchedSupplier && suppliers.length > 0) {
        // If product is Hardware, use Hardware supplier, else default to first
        if (product.category.toLowerCase().includes("hardware")) {
          matchedSupplier = suppliers.find((s) => s.name.toLowerCase().includes("hardware")) || suppliers[0];
        } else {
          matchedSupplier = suppliers[0];
        }
      }

      // 5. Determine recommended reorder quantity
      let recommendedReorderQty = 0;
      // Reorder criteria: stock <= threshold OR stockout projected in <= 14 days (or lead time + 3 days buffer)
      const leadTime = matchedSupplier?.leadTimeDays || 7;
      const alertThresholdDays = leadTime + 5; // buffer

      const needsReorder = 
        currentStock <= product.minStockThreshold || 
        (daysUntilStockout !== null && daysUntilStockout <= alertThresholdDays);

      if (needsReorder) {
        // Recommended amount: stock up to a 30-day supply, but at least to the minStockThreshold
        const target30DaySupply = Math.ceil(averageDailySales * 30);
        const stockDeficit = product.minStockThreshold - currentStock;
        recommendedReorderQty = Math.max(stockDeficit, target30DaySupply);
        
        // Round to nearest 10 for ordering convenience
        recommendedReorderQty = Math.ceil(recommendedReorderQty / 10) * 10;
        if (recommendedReorderQty <= 0) {
          recommendedReorderQty = 50; // default minimum batch
        }
      }

      return {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        currentStock,
        minStockThreshold: product.minStockThreshold,
        averageDailySales,
        daysUntilStockout,
        recommendedReorderQty,
        supplierName: matchedSupplier ? matchedSupplier.name : null,
        supplierId: matchedSupplier ? matchedSupplier.id : null,
        leadTimeDays: matchedSupplier ? matchedSupplier.leadTimeDays : null,
      };
    });

    return { success: true, forecastingData };
  } catch (error: any) {
    console.error("Error in getForecastingData:", error);
    return { success: false, error: "Failed to load forecasting analytics" };
  }
}
