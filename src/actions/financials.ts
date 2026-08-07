"use server";

import { prisma } from "@/lib/prisma";
import { startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import { verifyActionPermission } from "@/lib/permissions";

export async function getFinancialOverview(filters?: {
  startDate?: string;
  endDate?: string;
}) {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;
    
    // Build date filters
    let dateFilter: any = {};
    if (filters?.startDate || filters?.endDate) {
      if (filters.startDate) dateFilter.gte = new Date(filters.startDate);
      if (filters.endDate) dateFilter.lte = new Date(filters.endDate);
    } else {
      // Default to last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      dateFilter.gte = thirtyDaysAgo;
    }

    // 1. Get Sales
    const sales = await prisma.sale.findMany({
      where: {
        organizationId: orgId,
        createdAt: dateFilter,
      },
      include: {
        items: true,
      },
    });

    // 2. Get Expenses
    const expenses = await prisma.expense.findMany({
      where: {
        organizationId: orgId,
        date: dateFilter,
      },
    });

    // 3. Compute Metrics
    let grossRevenue = 0;
    let cogs = 0; // Cost of Goods Sold

    sales.forEach((sale) => {
      grossRevenue += sale.totalAmount;
      sale.items.forEach((item) => {
        // Calculate item cost
        cogs += (item.costPrice || 0) * item.quantity;
      });
    });

    let operatingExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    let grossProfit = grossRevenue - cogs;
    let netProfit = grossProfit - operatingExpenses;

    let grossMarginPercent = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;
    let netMarginPercent = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;

    return {
      success: true,
      data: {
        grossRevenue: parseFloat(grossRevenue.toFixed(2)),
        cogs: parseFloat(cogs.toFixed(2)),
        grossProfit: parseFloat(grossProfit.toFixed(2)),
        operatingExpenses: parseFloat(operatingExpenses.toFixed(2)),
        netProfit: parseFloat(netProfit.toFixed(2)),
        grossMarginPercent: parseFloat(grossMarginPercent.toFixed(1)),
        netMarginPercent: parseFloat(netMarginPercent.toFixed(1)),
      },
    };
  } catch (error: any) {
    console.error("Error in getFinancialOverview Server Action:", error);
    return { success: false, error: "Failed to load financial overview" };
  }
}

export async function getProductProfitability() {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    // Fetch all products with their sold items
    const products = await prisma.product.findMany({
      where: { organizationId: orgId },
      include: {
        sales: {
          include: {
            sale: true,
          },
        },
      },
    });

    const list = products.map((product) => {
      let qtySold = 0;
      let revenue = 0;
      let cost = 0;

      product.sales.forEach((saleItem) => {
        qtySold += saleItem.quantity;
        // Calculate revenue based on sale item unit price
        revenue += saleItem.unitPrice * saleItem.quantity;
        // Calculate cost based on snapshotted cost price
        cost += (saleItem.costPrice || product.costPrice) * saleItem.quantity;
      });

      const profit = revenue - cost;
      const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        qtySold,
        revenue: parseFloat(revenue.toFixed(2)),
        cost: parseFloat(cost.toFixed(2)),
        profit: parseFloat(profit.toFixed(2)),
        margin: parseFloat(margin.toFixed(1)),
      };
    }).sort((a, b) => b.profit - a.profit); // Sort by highest gross profit contribution

    return { success: true, productProfitability: list };
  } catch (error: any) {
    console.error("Error fetching product profitability:", error);
    return { success: false, error: "Failed to load product margins" };
  }
}

export async function getCategoryProfitability() {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const saleItems = await prisma.saleItem.findMany({
      where: {
        sale: { organizationId: orgId },
      },
      include: {
        product: true,
      },
    });

    const categoryMap = new Map<
      string,
      { revenue: number; cost: number; qtySold: number }
    >();

    saleItems.forEach((item) => {
      const category = item.product.category || "Uncategorized";
      const current = categoryMap.get(category) || { revenue: 0, cost: 0, qtySold: 0 };
      
      const itemRev = item.unitPrice * item.quantity;
      const itemCost = (item.costPrice || item.product.costPrice) * item.quantity;

      categoryMap.set(category, {
        revenue: current.revenue + itemRev,
        cost: current.cost + itemCost,
        qtySold: current.qtySold + item.quantity,
      });
    });

    const list = Array.from(categoryMap.entries()).map(([name, metrics]) => {
      const profit = metrics.revenue - metrics.cost;
      const margin = metrics.revenue > 0 ? (profit / metrics.revenue) * 100 : 0;

      return {
        name,
        qtySold: metrics.qtySold,
        revenue: parseFloat(metrics.revenue.toFixed(2)),
        cost: parseFloat(metrics.cost.toFixed(2)),
        profit: parseFloat(profit.toFixed(2)),
        margin: parseFloat(margin.toFixed(1)),
      };
    }).sort((a, b) => b.profit - a.profit);

    return { success: true, categoryProfitability: list };
  } catch (error: any) {
    console.error("Error fetching category profitability:", error);
    return { success: false, error: "Failed to load category margins" };
  }
}

export async function getMonthlyTrend() {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;
    const trendData = [];

    // Calculate metrics for the last 6 months
    for (let i = 5; i >= 0; i--) {
      const monthStart = startOfMonth(subMonths(new Date(), i));
      const monthEnd = endOfMonth(subMonths(new Date(), i));
      const label = format(monthStart, "MMM yyyy");

      // Sales for this month
      const sales = await prisma.sale.findMany({
        where: {
          organizationId: orgId,
          createdAt: {
            gte: monthStart,
            lte: monthEnd,
          },
        },
        include: {
          items: true,
        },
      });

      // Expenses for this month
      const expenses = await prisma.expense.findMany({
        where: {
          organizationId: orgId,
          date: {
            gte: monthStart,
            lte: monthEnd,
          },
        },
      });

      let revenue = 0;
      let cogs = 0;

      sales.forEach((sale) => {
        revenue += sale.totalAmount;
        sale.items.forEach((item) => {
          cogs += (item.costPrice || 0) * item.quantity;
        });
      });

      const opex = expenses.reduce((sum, exp) => sum + exp.amount, 0);
      const netProfit = revenue - cogs - opex;

      trendData.push({
        name: label,
        revenue: parseFloat(revenue.toFixed(2)),
        cost: parseFloat((cogs + opex).toFixed(2)),
        netProfit: parseFloat(netProfit.toFixed(2)),
      });
    }

    return { success: true, monthlyTrend: trendData };
  } catch (error: any) {
    console.error("Error generating monthly financial trends:", error);
    return { success: false, error: "Failed to load monthly trend data" };
  }
}
