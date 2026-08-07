import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SalesWorkspace } from "@/components/sales/SalesWorkspace";

export default async function SalesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");
  const orgId = session.user.organizationId;

  // Fetch products with their inventory quantities
  const products = await prisma.product.findMany({
    where: { organizationId: orgId },
    select: {
      id: true,
      sku: true,
      name: true,
      category: true,
      price: true,
      inventoryItems: {
        select: {
          locationId: true,
          quantity: true,
        }
      }
    },
    orderBy: { name: "asc" }
  });

  // Fetch locations
  const locations = await prisma.inventoryLocation.findMany({
    where: { organizationId: orgId },
    select: {
      id: true,
      name: true,
      type: true,
    },
    orderBy: { name: "asc" }
  });

  // Fetch customers with their loyalty account details
  const rawCustomers = await prisma.customer.findMany({
    where: { organizationId: orgId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      loyaltyAccount: {
        select: {
          points: true,
          tier: true,
        }
      },
      sales: {
        select: {
          totalAmount: true
        }
      }
    },
    orderBy: { name: "asc" }
  });

  const customers = rawCustomers.map(c => ({
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    points: c.loyaltyAccount?.points ?? 0,
    tier: c.loyaltyAccount?.tier ?? "BRONZE",
    lifetimeValue: c.sales.reduce((sum, s) => sum + s.totalAmount, 0),
  }));

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Sales & POS Terminal</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Record new retail transactions, manage checkout carts, and auto-decrement inventory stock.</p>
      </div>

      <SalesWorkspace 
        initialProducts={products} 
        locations={locations} 
        initialCustomers={customers} 
      />
    </div>
  );
}
