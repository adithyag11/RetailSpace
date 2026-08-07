import { verifyActionPermission } from "@/lib/permissions";
import { getScheduledReports } from "@/actions/reporting";
import { ReportsWorkspace } from "@/components/dashboard/ReportsWorkspace";

export default async function ReportsPage() {
  // Enforce server-level RBAC block
  await verifyActionPermission("VIEW_FINANCIALS");

  const subRes = await getScheduledReports();
  const initialSubscriptions = subRes.success && subRes.subscriptions ? subRes.subscriptions : [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between no-print">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Reports & Scheduling</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Analyze operation metrics and schedule automated business report digests.
          </p>
        </div>
      </div>

      <ReportsWorkspace initialSubscriptions={initialSubscriptions} />
    </div>
  );
}
