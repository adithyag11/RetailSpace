import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LayoutDashboard, TrendingUp, CreditCard } from "lucide-react";

// Server Actions
import { getFinancialOverview, getMonthlyTrend, getProductProfitability, getCategoryProfitability } from "@/actions/financials";
import { getExpenses, getExpenseCategories } from "@/actions/expense";

// Sub-Tab Components
import { OverviewTab } from "@/components/financials/OverviewTab";
import { MarginsTab } from "@/components/financials/MarginsTab";
import { ExpensesTab } from "@/components/financials/ExpensesTab";

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function FinancialsPage(props: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");

  const searchParamsResolved = await props.searchParams;
  const activeTab = searchParamsResolved.tab || "overview";

  // Fetch all financials data in parallel
  const [
    overviewRes,
    trendRes,
    productMarginsRes,
    categoryMarginsRes,
    expensesRes,
    categoriesRes
  ] = await Promise.all([
    getFinancialOverview(),
    getMonthlyTrend(),
    getProductProfitability(),
    getCategoryProfitability(),
    getExpenses(),
    getExpenseCategories(),
  ]);

  // Extract data with fallback defaults
  const overview = overviewRes.success && overviewRes.data ? overviewRes.data : {
    grossRevenue: 0,
    cogs: 0,
    grossProfit: 0,
    operatingExpenses: 0,
    netProfit: 0,
    grossMarginPercent: 0,
    netMarginPercent: 0,
  };

  const trend = trendRes.success && trendRes.monthlyTrend ? trendRes.monthlyTrend : [];
  const productMargins = productMarginsRes.success && productMarginsRes.productProfitability ? productMarginsRes.productProfitability : [];
  const categoryMargins = categoryMarginsRes.success && categoryMarginsRes.categoryProfitability ? categoryMarginsRes.categoryProfitability : [];
  
  // Cast Prisma model types for custom fields
  const expenses = expensesRes.success && expensesRes.expenses ? (expensesRes.expenses as any[]) : [];
  const categories = categoriesRes.success && categoriesRes.categories ? categoriesRes.categories : [];

  const tabs = [
    { id: "overview", label: "Financial Overview", icon: LayoutDashboard },
    { id: "margins", label: "Margins & Profitability", icon: TrendingUp },
    { id: "expenses", label: "Expenses Log", icon: CreditCard },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Financials & Profitability</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Track business expenses, gross/net margins, and overall store profitability.
          </p>
        </div>
      </div>

      {/* Tab bar navigation */}
      <div className="flex flex-wrap gap-2 p-1.5 border border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/30 rounded-xl backdrop-blur-xl max-w-fit shadow-inner">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={`/financials?tab=${tab.id}`}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? "bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200/40 dark:border-slate-800/40"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/50 dark:hover:bg-slate-800/30"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Render subcomponents based on selected tab */}
      <div className="mt-6">
        {activeTab === "overview" && (
          <OverviewTab overview={overview} trend={trend} />
        )}
        {activeTab === "margins" && (
          <MarginsTab productMargins={productMargins} categoryMargins={categoryMargins} />
        )}
        {activeTab === "expenses" && (
          <ExpensesTab expenses={expenses} categories={categories} />
        )}
      </div>
    </div>
  );
}
