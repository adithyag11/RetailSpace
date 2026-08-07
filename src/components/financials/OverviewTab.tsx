"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { DollarSign, ArrowUpRight, TrendingUp, ShieldAlert, CreditCard } from "lucide-react";

interface OverviewTabProps {
  overview: {
    grossRevenue: number;
    cogs: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    grossMarginPercent: number;
    netMarginPercent: number;
  };
  trend: {
    name: string;
    revenue: number;
    cost: number;
    netProfit: number;
  }[];
}

export function OverviewTab({ overview, trend }: OverviewTabProps) {
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = theme === "dark";

  return (
    <div className="space-y-6">
      {/* Metrics Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {/* Gross Revenue */}
        <Card className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 dark:from-blue-950/20 dark:to-indigo-950/20 backdrop-blur-xl border-blue-200/50 dark:border-blue-800/30 shadow-md hover:scale-[1.02] transition-transform duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Gross Revenue</CardTitle>
            <DollarSign className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">${overview.grossRevenue.toLocaleString()}</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span>Total checkout revenue</span>
            </p>
          </CardContent>
        </Card>

        {/* Cost of Goods Sold */}
        <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 dark:from-amber-950/20 dark:to-orange-950/20 backdrop-blur-xl border-amber-200/50 dark:border-amber-800/30 shadow-md hover:scale-[1.02] transition-transform duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Cost of Goods (COGS)</CardTitle>
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">${overview.cogs.toLocaleString()}</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
              Cost of stock sold
            </p>
          </CardContent>
        </Card>

        {/* Gross Profit */}
        <Card className="bg-gradient-to-br from-emerald-500/10 to-teal-500/10 dark:from-emerald-950/20 dark:to-teal-950/20 backdrop-blur-xl border-emerald-200/50 dark:border-emerald-800/30 shadow-md hover:scale-[1.02] transition-transform duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Gross Profit</CardTitle>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">${overview.grossProfit.toLocaleString()}</div>
            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
              Margin: {overview.grossMarginPercent}%
            </p>
          </CardContent>
        </Card>

        {/* Operating Expenses */}
        <Card className="bg-gradient-to-br from-rose-500/10 to-red-500/10 dark:from-rose-950/20 dark:to-red-950/20 backdrop-blur-xl border-rose-200/50 dark:border-rose-800/30 shadow-md hover:scale-[1.02] transition-transform duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider">Operating Expenses</CardTitle>
            <CreditCard className="w-4 h-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">${overview.operatingExpenses.toLocaleString()}</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
              Rent, bills, payroll, etc.
            </p>
          </CardContent>
        </Card>

        {/* Net Profit */}
        <Card className={`bg-gradient-to-br from-violet-500/10 to-purple-500/10 dark:from-violet-950/20 dark:to-purple-950/20 backdrop-blur-xl border-violet-200/50 dark:border-violet-800/30 shadow-md hover:scale-[1.02] transition-transform duration-200`}>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider">Net Profit</CardTitle>
            <DollarSign className="w-4 h-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${overview.netProfit >= 0 ? "text-slate-900 dark:text-white" : "text-rose-600 dark:text-rose-400"}`}>
              {overview.netProfit < 0 ? "-" : ""}${Math.abs(overview.netProfit).toLocaleString()}
            </div>
            <p className="text-[10px] text-purple-600 dark:text-purple-400 mt-1 font-medium">
              Net Margin: {overview.netMarginPercent}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Graph Card */}
      <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
        <CardHeader>
          <CardTitle className="text-slate-900 dark:text-white tracking-tight">Monthly Financial Trends</CardTitle>
          <CardDescription className="text-slate-500 dark:text-slate-400">Comparing Revenue, Total Costs (COGS + Expenses), and Net Profit over the last 6 months.</CardDescription>
        </CardHeader>
        <CardContent className="h-[350px] w-full pt-4">
          {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#334155" : "#e2e8f0"} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: isDark ? "#94a3b8" : "#64748b", fontSize: 12 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: isDark ? "#94a3b8" : "#64748b", fontSize: 12 }}
                  tickFormatter={(value) => `$${value}`}
                />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: "12px", 
                    border: isDark ? "1px solid #334155" : "none", 
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                    backgroundColor: isDark ? "#0f172a" : "#ffffff",
                    color: isDark ? "#f8fafc" : "#0f172a"
                  }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Area name="Gross Revenue" type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRevenue)" />
                <Area name="Total Cost" type="monotone" dataKey="cost" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#colorCost)" />
                <Area name="Net Profit" type="monotone" dataKey="netProfit" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorNet)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
