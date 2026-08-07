"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function getOrgId() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) throw new Error("Unauthorized");
  return session.user.organizationId;
}

export type CustomerListItem = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  points: number;
  tier: string;
  lifetimeValue: number;
  lastVisitDate: Date | null;
  createdAt: Date;
};

export async function getCustomers(): Promise<{ success: boolean; customers?: CustomerListItem[]; error?: string }> {
  try {
    const orgId = await getOrgId();

    const customersList = await prisma.customer.findMany({
      where: { organizationId: orgId },
      include: {
        loyaltyAccount: true,
        sales: {
          select: {
            totalAmount: true,
          },
        },
        visits: {
          orderBy: { visitDate: "desc" },
          take: 1,
          select: {
            visitDate: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    const formattedCustomers: CustomerListItem[] = customersList.map((c) => {
      const points = c.loyaltyAccount?.points || 0;
      const tier = c.loyaltyAccount?.tier || "BRONZE";
      const lifetimeValue = c.sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
      const lastVisitDate = c.visits[0]?.visitDate || null;

      return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        points,
        tier,
        lifetimeValue: parseFloat(lifetimeValue.toFixed(2)),
        lastVisitDate,
        createdAt: c.createdAt,
      };
    });

    return { success: true, customers: formattedCustomers };
  } catch (error: any) {
    console.error("Error fetching customers list:", error);
    return { success: false, error: "Failed to fetch customers list" };
  }
}

export async function createCustomer(data: { name: string; email?: string; phone?: string }) {
  try {
    const orgId = await getOrgId();

    // Check if email or phone is already taken within organization
    if (data.email) {
      const existingEmail = await prisma.customer.findFirst({
        where: { organizationId: orgId, email: data.email },
      });
      if (existingEmail) {
        return { success: false, error: "A customer with this email already exists." };
      }
    }

    if (data.phone) {
      const existingPhone = await prisma.customer.findFirst({
        where: { organizationId: orgId, phone: data.phone },
      });
      if (existingPhone) {
        return { success: false, error: "A customer with this phone number already exists." };
      }
    }

    const customer = await prisma.$transaction(async (tx) => {
      // 1. Create customer
      const newCustomer = await tx.customer.create({
        data: {
          organizationId: orgId,
          name: data.name,
          email: data.email || null,
          phone: data.phone || null,
        },
      });

      // 2. Create loyalty account
      await tx.loyaltyAccount.create({
        data: {
          customerId: newCustomer.id,
          points: 0,
          tier: "BRONZE",
        },
      });

      // 3. Log initial transaction
      await tx.loyaltyTransaction.create({
        data: {
          loyaltyAccountId: (
            await tx.loyaltyAccount.findUniqueOrThrow({ where: { customerId: newCustomer.id } })
          ).id,
          type: "EARNED",
          points: 0,
          description: "Loyalty Account Activated",
        },
      });

      return newCustomer;
    });

    revalidatePath("/customers");
    revalidatePath("/sales");
    return { success: true, customer };
  } catch (error: any) {
    console.error("Error creating customer:", error);
    return { success: false, error: "Failed to create customer profile." };
  }
}

export async function updateCustomer(
  id: string,
  data: { name?: string; email?: string; phone?: string }
) {
  try {
    const orgId = await getOrgId();

    const existing = await prisma.customer.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!existing) {
      return { success: false, error: "Customer not found." };
    }

    // Verify uniqueness for email/phone if changed
    if (data.email && data.email !== existing.email) {
      const emailDup = await prisma.customer.findFirst({
        where: { organizationId: orgId, email: data.email },
      });
      if (emailDup) return { success: false, error: "Email already in use." };
    }

    if (data.phone && data.phone !== existing.phone) {
      const phoneDup = await prisma.customer.findFirst({
        where: { organizationId: orgId, phone: data.phone },
      });
      if (phoneDup) return { success: false, error: "Phone already in use." };
    }

    const updated = await prisma.customer.update({
      where: { id },
      data,
    });

    revalidatePath("/customers");
    return { success: true, customer: updated };
  } catch (error: any) {
    console.error("Error updating customer:", error);
    return { success: false, error: "Failed to update customer profile." };
  }
}

export async function getCustomerDetails(id: string) {
  try {
    const orgId = await getOrgId();

    const customer = await prisma.customer.findFirst({
      where: { id, organizationId: orgId },
      include: {
        loyaltyAccount: {
          include: {
            transactions: {
              orderBy: { createdAt: "desc" },
            },
          },
        },
        sales: {
          orderBy: { createdAt: "desc" },
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
        visits: {
          orderBy: { visitDate: "desc" },
        },
      },
    });

    if (!customer) {
      return { success: false, error: "Customer not found." };
    }

    return { success: true, customer };
  } catch (error: any) {
    console.error("Error fetching customer details:", error);
    return { success: false, error: "Failed to load customer profile details." };
  }
}

export async function logCustomerVisit(customerId: string, notes?: string) {
  try {
    const orgId = await getOrgId();
    
    // Verify customer belongs to organization
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, organizationId: orgId },
    });

    if (!customer) {
      return { success: false, error: "Customer not found." };
    }

    const visit = await prisma.customerVisit.create({
      data: {
        customerId,
        notes: notes || null,
      },
    });

    revalidatePath("/customers");
    return { success: true, visit };
  } catch (error: any) {
    console.error("Error logging visit:", error);
    return { success: false, error: "Failed to log visit record" };
  }
}
