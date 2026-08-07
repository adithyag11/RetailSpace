import { OverviewCards } from "@/components/dashboard/OverviewCards";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { PlannerBoard } from "@/components/dashboard/PlannerBoard";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");
  const orgId = session.user.organizationId;

  // Fetch sales for the last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const sales = await prisma.sale.findMany({
    where: {
      organizationId: orgId,
      createdAt: { gte: sevenDaysAgo }
    },
    orderBy: { createdAt: "asc" }
  });

  // Process data for the chart (rolling 7 days)
  const chartDataMap = new Map<string, number>();
  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Initialize chart map for each of the last 7 days
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayName = daysOfWeek[d.getDay()];
    chartDataMap.set(dayName, 0);
  }

  // Sum sales totals by day
  sales.forEach(sale => {
    const dayName = daysOfWeek[new Date(sale.createdAt).getDay()];
    if (chartDataMap.has(dayName)) {
      chartDataMap.set(dayName, (chartDataMap.get(dayName) || 0) + sale.totalAmount);
    }
  });

  // Convert to order-preserving list of data points
  const chartData: { name: string; sales: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayName = daysOfWeek[d.getDay()];
    chartData.push({
      name: dayName,
      sales: parseFloat((chartDataMap.get(dayName) || 0).toFixed(2))
    });
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Workhorse Dashboard
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Overview of your retail operations today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="hidden sm:flex gap-2 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-sm">
            <Download className="w-4 h-4" />
            Download Report
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20">
            Generate Insights
          </Button>
        </div>
      </div>

      <OverviewCards />

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-5">
        <SalesChart data={chartData} />
        <ActivityFeed />
      </div>

      {/* Planner Desk Section */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
        <PlannerBoard />
      </div>
    </div>
  );
}
