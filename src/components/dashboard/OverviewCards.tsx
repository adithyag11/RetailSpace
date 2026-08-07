import { Users, DollarSign, AlertTriangle, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export async function OverviewCards() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");
  const orgId = session.user.organizationId;

  // Fetch data
  const staffCount = await prisma.user.count({
    where: { organizationId: orgId, role: { not: "ADMIN" } }
  });
  
  const clockedIn = await prisma.attendanceLog.count({
    where: { organizationId: orgId, clockOut: null }
  });

  const items = await prisma.inventoryItem.findMany({
    where: { product: { organizationId: orgId } },
    include: { product: true }
  });
  
  const totalValue = items.reduce((acc, item) => acc + (item.quantity * item.product.price), 0);

  const products = await prisma.product.findMany({
    where: { organizationId: orgId },
    include: { inventoryItems: true }
  });
  
  let lowStockCount = 0;
  products.forEach(p => {
    const totalQ = p.inventoryItems.reduce((acc, i) => acc + i.quantity, 0);
    if (totalQ <= p.minStockThreshold) {
      lowStockCount++;
    }
  });

  // Calculate dynamic sales volume metrics
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todaySales = await prisma.sale.findMany({
    where: {
      organizationId: orgId,
      createdAt: { gte: todayStart }
    }
  });
  const todayVolume = todaySales.reduce((acc, s) => acc + s.totalAmount, 0);

  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const yesterdaySales = await prisma.sale.findMany({
    where: {
      organizationId: orgId,
      createdAt: { gte: yesterdayStart, lt: todayStart }
    }
  });
  const yesterdayVolume = yesterdaySales.reduce((acc, s) => acc + s.totalAmount, 0);

  let salesTrend = "No previous sales";
  let salesTrendUp = true;

  if (yesterdayVolume > 0) {
    const pct = ((todayVolume - yesterdayVolume) / yesterdayVolume) * 100;
    salesTrend = `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}% from yesterday`;
    salesTrendUp = pct >= 0;
  } else if (todayVolume > 0) {
    salesTrend = "+100% from yesterday";
    salesTrendUp = true;
  }

  const cards = [
    {
      title: "Total Active Staff",
      value: staffCount.toString(),
      icon: Users,
      description: `${clockedIn} currently clocked in`,
      trend: "Real-time",
      trendUp: true,
      color: "text-blue-500",
      bgHover: "group-hover:bg-blue-50 dark:group-hover:bg-blue-900/20"
    },
    {
      title: "Inventory Value",
      value: `$${totalValue.toLocaleString()}`,
      icon: DollarSign,
      description: `Across ${items.length} locations`,
      trend: "Real-time",
      trendUp: true,
      color: "text-emerald-500",
      bgHover: "group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/20"
    },
    {
      title: "Low Stock Alerts",
      value: lowStockCount.toString(),
      icon: AlertTriangle,
      description: "Items below minimum threshold",
      trend: lowStockCount > 0 ? "Requires attention" : "All good",
      trendUp: lowStockCount === 0, 
      alert: lowStockCount > 0,
      color: "text-amber-500",
      bgHover: "group-hover:bg-amber-100 dark:group-hover:bg-amber-900/30"
    },
    {
      title: "Daily Sales Volume",
      value: `$${todayVolume.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: Activity,
      description: "Based on POS data",
      trend: salesTrend,
      trendUp: salesTrendUp,
      color: "text-purple-500",
      bgHover: "group-hover:bg-purple-50 dark:group-hover:bg-purple-900/20"
    },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card, idx) => (
        <Card 
          key={idx} 
          className={`group relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 ${card.alert ? "border-amber-200 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/20 shadow-[0_0_15px_rgba(251,191,36,0.1)]" : ""}`}
        >
          <div className={`absolute inset-0 opacity-0 transition-opacity duration-300 ${card.bgHover}`}></div>
          <CardHeader className="flex flex-row items-center justify-between pb-2 relative z-10">
            <CardTitle className="text-sm font-semibold text-slate-600 dark:text-slate-300 tracking-tight">
              {card.title}
            </CardTitle>
            <div className={`p-2 rounded-lg bg-white dark:bg-slate-800 shadow-sm transition-transform duration-300 group-hover:scale-110 ${card.color}`}>
              <card.icon className="w-5 h-5" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{card.value}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">{card.description}</p>
            <div className={`text-xs font-semibold mt-3 flex items-center gap-1 ${card.trendUp ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
              {card.trend}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
