"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";

export async function getExpenses() {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const expenses = await prisma.expense.findMany({
      where: { organizationId: orgId },
      include: {
        category: true,
      },
      orderBy: { date: "desc" },
    });
    return { success: true, expenses };
  } catch (error: any) {
    console.error("Error fetching expenses:", error);
    return { success: false, error: error.message || "Failed to fetch expenses" };
  }
}

export async function getExpenseCategories() {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const categories = await prisma.expenseCategory.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    });
    return { success: true, categories };
  } catch (error: any) {
    console.error("Error fetching expense categories:", error);
    return { success: false, error: error.message || "Failed to fetch categories" };
  }
}

export async function createExpenseCategory(name: string) {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;
    const normalizedName = name.trim();

    if (!normalizedName) return { success: false, error: "Category name is required" };

    const existing = await prisma.expenseCategory.findFirst({
      where: { organizationId: orgId, name: { equals: normalizedName } },
    });

    if (existing) {
      return { success: false, error: "Category already exists" };
    }

    const category = await prisma.expenseCategory.create({
      data: {
        organizationId: orgId,
        name: normalizedName,
      },
    });

    await logActivity(
      "Created expense category",
      `Created category "${normalizedName}"`
    );

    revalidatePath("/financials");
    return { success: true, category };
  } catch (error: any) {
    console.error("Error creating expense category:", error);
    return { success: false, error: error.message || "Failed to create category" };
  }
}

export async function createExpense(data: {
  categoryId: string;
  amount: number;
  description?: string;
  date: Date;
}) {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    if (!data.categoryId) return { success: false, error: "Category is required" };
    if (!data.amount || data.amount <= 0) return { success: false, error: "Amount must be greater than 0" };

    const category = await prisma.expenseCategory.findUnique({
      where: { id: data.categoryId },
    });

    if (!category || category.organizationId !== orgId) {
      return { success: false, error: "Invalid category selected" };
    }

    const expense = await prisma.expense.create({
      data: {
        organizationId: orgId,
        categoryId: data.categoryId,
        amount: data.amount,
        description: data.description || null,
        date: new Date(data.date),
      },
    });

    await logActivity(
      "Recorded expense",
      `Recorded expense of $${data.amount.toFixed(2)} under category "${category.name}"`
    );

    revalidatePath("/financials");
    return { success: true, expense };
  } catch (error: any) {
    console.error("Error creating expense:", error);
    return { success: false, error: error.message || "Failed to log expense" };
  }
}

export async function deleteExpense(id: string) {
  try {
    const user = await verifyActionPermission("VIEW_FINANCIALS");
    const orgId = user.organizationId;

    const existing = await prisma.expense.findUnique({ 
      where: { id },
      include: { category: true }
    });

    if (!existing || existing.organizationId !== orgId) {
      return { success: false, error: "Expense not found" };
    }

    await prisma.expense.delete({ where: { id } });

    await logActivity(
      "Deleted expense",
      `Deleted expense of $${existing.amount.toFixed(2)} from category "${existing.category.name}"`
    );

    revalidatePath("/financials");
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting expense:", error);
    return { success: false, error: error.message || "Failed to delete expense" };
  }
}
