"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";
import { resend } from "@/lib/resend";

export async function getFinancialReportData(startDate: string, endDate: string) {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    // Fetch sales
    const sales = await prisma.sale.findMany({
      where: {
        organizationId: orgId,
        createdAt: { gte: start, lte: end },
      },
      include: {
        items: true,
      },
    });

    let grossRevenue = 0;
    let cogs = 0;

    sales.forEach((sale) => {
      grossRevenue += sale.totalAmount;
      sale.items.forEach((item) => {
        cogs += (item.costPrice || 0) * item.quantity;
      });
    });

    // Fetch expenses
    const expenses = await prisma.expense.findMany({
      where: {
        organizationId: orgId,
        date: { gte: start, lte: end },
      },
    });

    const operatingExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const grossProfit = grossRevenue - cogs;
    const netProfit = grossProfit - operatingExpenses;

    const grossMarginPercent = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;
    const netMarginPercent = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;

    return {
      success: true,
      data: {
        startDate,
        endDate,
        grossRevenue: parseFloat(grossRevenue.toFixed(2)),
        cogs: parseFloat(cogs.toFixed(2)),
        grossProfit: parseFloat(grossProfit.toFixed(2)),
        operatingExpenses: parseFloat(operatingExpenses.toFixed(2)),
        netProfit: parseFloat(netProfit.toFixed(2)),
        grossMarginPercent: parseFloat(grossMarginPercent.toFixed(2)),
        netMarginPercent: parseFloat(netMarginPercent.toFixed(2)),
        transactionCount: sales.length,
      },
    };
  } catch (error: any) {
    console.error("Error generating financial report:", error);
    return { success: false, error: error.message || "Failed to load financial report data" };
  }
}

export async function getInventoryReportData() {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const products = await prisma.product.findMany({
      where: { organizationId: orgId },
      include: {
        inventoryItems: {
          include: {
            location: true,
          },
        },
      },
    });

    let totalProducts = products.length;
    let totalItemsStock = 0;
    let totalValuationCost = 0;
    let totalValuationRetail = 0;
    const lowStockItems: any[] = [];

    products.forEach((product) => {
      const stockQty = product.inventoryItems.reduce((sum, item) => sum + item.quantity, 0);
      totalItemsStock += stockQty;
      totalValuationCost += stockQty * (product.costPrice || 0);
      totalValuationRetail += stockQty * product.price;

      if (stockQty <= product.minStockThreshold) {
        lowStockItems.push({
          id: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          threshold: product.minStockThreshold,
          quantity: stockQty,
        });
      }
    });

    // Group items by category for distribution
    const categoryDistribution: Record<string, { count: number; value: number }> = {};
    products.forEach((product) => {
      const stockQty = product.inventoryItems.reduce((sum, item) => sum + item.quantity, 0);
      const retailValue = stockQty * product.price;

      if (!categoryDistribution[product.category]) {
        categoryDistribution[product.category] = { count: 0, value: 0 };
      }
      categoryDistribution[product.category].count += stockQty;
      categoryDistribution[product.category].value = parseFloat(
        (categoryDistribution[product.category].value + retailValue).toFixed(2)
      );
    });

    return {
      success: true,
      data: {
        totalProducts,
        totalItemsStock,
        totalValuationCost: parseFloat(totalValuationCost.toFixed(2)),
        totalValuationRetail: parseFloat(totalValuationRetail.toFixed(2)),
        lowStockCount: lowStockItems.length,
        lowStockItems,
        categoryDistribution: Object.entries(categoryDistribution).map(([name, stats]) => ({
          name,
          quantity: stats.count,
          value: stats.value,
        })),
      },
    };
  } catch (error: any) {
    console.error("Error generating inventory report:", error);
    return { success: false, error: error.message || "Failed to load inventory report data" };
  }
}

export async function getSalesReportData(startDate: string, endDate: string) {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const sales = await prisma.sale.findMany({
      where: {
        organizationId: orgId,
        createdAt: { gte: start, lte: end },
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    let totalRevenue = 0;
    let totalItemsSold = 0;
    const productSalesMap: Record<string, { name: string; quantity: number; revenue: number }> = {};

    sales.forEach((sale) => {
      totalRevenue += sale.totalAmount;
      sale.items.forEach((item) => {
        totalItemsSold += item.quantity;

        if (!productSalesMap[item.productId]) {
          productSalesMap[item.productId] = {
            name: item.product.name,
            quantity: 0,
            revenue: 0,
          };
        }
        productSalesMap[item.productId].quantity += item.quantity;
        productSalesMap[item.productId].revenue = parseFloat(
          (productSalesMap[item.productId].revenue + item.unitPrice * item.quantity).toFixed(2)
        );
      });
    });

    const topSellers = Object.values(productSalesMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    return {
      success: true,
      data: {
        startDate,
        endDate,
        totalRevenue: parseFloat(totalRevenue.toFixed(2)),
        totalOrders: sales.length,
        totalItemsSold,
        averageOrderValue: sales.length > 0 ? parseFloat((totalRevenue / sales.length).toFixed(2)) : 0,
        topSellers,
        salesLog: sales.map((sale) => ({
          id: sale.id,
          date: sale.createdAt,
          customer: sale.customerName || "Walk-in Customer",
          total: sale.totalAmount,
          itemCount: sale.items.reduce((sum, item) => sum + item.quantity, 0),
        })),
      },
    };
  } catch (error: any) {
    console.error("Error generating sales report:", error);
    return { success: false, error: error.message || "Failed to load sales report data" };
  }
}

export async function createScheduledReport(data: {
  reportType: string;
  frequency: string;
  email: string;
}) {
  try {
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;

    const subscription = await prisma.scheduledReport.create({
      data: {
        organizationId: orgId,
        reportType: data.reportType.toUpperCase(),
        frequency: data.frequency.toUpperCase(),
        email: data.email.toLowerCase().trim(),
      },
    });

    await logActivity(
      "Scheduled reports delivery",
      `Scheduled ${data.frequency} ${data.reportType} report emails to ${data.email}`
    );

    revalidatePath("/reports");
    return { success: true, subscription };
  } catch (error: any) {
    console.error("Error creating scheduled report:", error);
    return { success: false, error: error.message || "Failed to subscribe report" };
  }
}

export async function getScheduledReports() {
  try {
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;

    const subscriptions = await prisma.scheduledReport.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, subscriptions };
  } catch (error: any) {
    console.error("Error fetching scheduled reports:", error);
    return { success: false, error: error.message || "Failed to load scheduled reports" };
  }
}

export async function deleteScheduledReport(id: string) {
  try {
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;

    const subscription = await prisma.scheduledReport.findFirst({
      where: { id, organizationId: orgId },
    });

    if (!subscription) {
      return { success: false, error: "Report subscription not found" };
    }

    await prisma.scheduledReport.delete({
      where: { id },
    });

    await logActivity(
      "Unscheduled reports delivery",
      `Cancelled scheduled ${subscription.frequency} ${subscription.reportType} report emails to ${subscription.email}`
    );

    revalidatePath("/reports");
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting scheduled report:", error);
    return { success: false, error: error.message || "Failed to cancel report subscription" };
  }
}

export async function triggerImmediateSendReport(id: string) {
  try {
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;

    const sub = await prisma.scheduledReport.findFirst({
      where: { id, organizationId: orgId },
      include: { organization: true },
    });

    if (!sub) {
      return { success: false, error: "Subscription not found" };
    }

    // Build email HTML depending on reportType
    let reportHtml = `<h2>${sub.organization.name} - ${sub.reportType} Report</h2>`;
    reportHtml += `<p>This is a manual test trigger of your ${sub.frequency.toLowerCase()} report subscription.</p>`;

    if (sub.reportType === "FINANCIAL") {
      const start = new Date();
      start.setDate(start.getDate() - 30);
      const res = await getFinancialReportData(start.toISOString().split("T")[0], new Date().toISOString().split("T")[0]);
      if (res.success && res.data) {
        const d = res.data;
        reportHtml += `
          <h3>30-Day Financial Summary</h3>
          <ul>
            <li><strong>Gross Revenue:</strong> $${d.grossRevenue}</li>
            <li><strong>Cost of Goods (COGS):</strong> $${d.cogs}</li>
            <li><strong>Gross Profit:</strong> $${d.grossProfit}</li>
            <li><strong>Operating Expenses:</strong> $${d.operatingExpenses}</li>
            <li><strong>Net Profit:</strong> $${d.netProfit}</li>
            <li><strong>Net Margin:</strong> ${d.netMarginPercent}%</li>
          </ul>
        `;
      }
    } else if (sub.reportType === "INVENTORY") {
      const res = await getInventoryReportData();
      if (res.success && res.data) {
        const d = res.data;
        reportHtml += `
          <h3>Inventory Status Summary</h3>
          <ul>
            <li><strong>Total SKUs cataloged:</strong> ${d.totalProducts}</li>
            <li><strong>Total physical stock quantity:</strong> ${d.totalItemsStock}</li>
            <li><strong>Stock valuation (Retail):</strong> $${d.totalValuationRetail}</li>
            <li><strong>Low stock alert count:</strong> ${d.lowStockCount}</li>
          </ul>
        `;
      }
    } else {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      const res = await getSalesReportData(start.toISOString().split("T")[0], new Date().toISOString().split("T")[0]);
      if (res.success && res.data) {
        const d = res.data;
        reportHtml += `
          <h3>7-Day Sales Summary</h3>
          <ul>
            <li><strong>Total sales revenue:</strong> $${d.totalRevenue}</li>
            <li><strong>Total transaction counts:</strong> ${d.totalOrders}</li>
            <li><strong>Total item units sold:</strong> ${d.totalItemsSold}</li>
            <li><strong>Average transaction amount:</strong> $${d.averageOrderValue}</li>
          </ul>
        `;
      }
    }

    reportHtml += `<p style="font-size:11px;color:#999;margin-top:20px;">Powered by Workhorse Retail Manager operational daemon.</p>`;

    // Send email using Resend
    if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== 're_123') {
      await resend.emails.send({
        from: "Workhorse Reports <onboarding@resend.dev>",
        to: [sub.email],
        subject: `[TEST MODE] ${sub.frequency} ${sub.reportType} Report - ${sub.organization.name}`,
        html: reportHtml,
      });
      await logActivity(
        "Sent manual report email",
        `Sent report email for subscription ${sub.id.slice(0, 8)} to ${sub.email}`
      );
      return { success: true, message: `Report dispatched successfully to ${sub.email}.` };
    } else {
      console.log(`[TEST MODE] Triggered report mail dispatch to ${sub.email}:\n`, reportHtml);
      return { 
        success: true, 
        message: `[TEST MODE Active] Report email logged to server console. Email: ${sub.email}` 
      };
    }
  } catch (error: any) {
    console.error("Error triggering manual report dispatch:", error);
    return { success: false, error: error.message || "Failed to trigger report dispatch" };
  }
}
