import { getCustomers } from "@/actions/customer";
import { getCoupons } from "@/actions/coupon";
import { CustomerWorkspace } from "@/components/crm/CustomerWorkspace";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function CustomersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");

  // Fetch data
  const custRes = await getCustomers();
  const coupRes = await getCoupons();

  const customersList = custRes.success && custRes.customers ? custRes.customers : [];
  const couponsList = coupRes.success && coupRes.coupons ? coupRes.coupons : [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Customers & Loyalty CRM</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Manage customer relationships, view purchase behaviors, audit points balances, and issue discount coupons.
        </p>
      </div>

      <CustomerWorkspace initialCustomers={customersList} initialCoupons={couponsList} />
    </div>
  );
}
