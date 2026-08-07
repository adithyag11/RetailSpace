import { InventoryTable, InventoryItemProp } from "@/components/inventory/InventoryTable";
import { AddProductDialog } from "@/components/inventory/AddProductDialog";
import { Button } from "@/components/ui/button";
import { Download, Package, ShoppingBag, ArrowRightLeft, TrendingUp, ClipboardList, CornerDownLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

// UI Tab Components
import { PurchaseOrdersTab } from "@/components/inventory/PurchaseOrdersTab";
import { TransfersTab } from "@/components/inventory/TransfersTab";
import { ForecastingTab } from "@/components/inventory/ForecastingTab";
import { StockTakeTab } from "@/components/inventory/StockTakeTab";
import { ReturnsTab } from "@/components/inventory/ReturnsTab";

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function InventoryPage(props: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");
  const orgId = session.user.organizationId;

  const searchParamsResolved = await props.searchParams;
  const activeTab = searchParamsResolved.tab || "catalog";

  // Fetch core products database
  const products = await prisma.product.findMany({
    where: { organizationId: orgId },
    include: {
      inventoryItems: {
        include: { location: true }
      }
    },
    orderBy: { name: "asc" }
  });

  // Fetch locations
  const locations = await prisma.inventoryLocation.findMany({
    where: { organizationId: orgId },
    orderBy: { name: "asc" }
  });

  // Fetch suppliers
  const suppliers = await prisma.supplier.findMany({
    where: { organizationId: orgId },
    orderBy: { name: "asc" }
  });

  // Calculate metrics
  const totalProducts = products.length;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const tableData: InventoryItemProp[] = [];

  products.forEach(product => {
    let productTotalQuantity = 0;
    
    if (product.inventoryItems.length === 0) {
      tableData.push({
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        quantity: 0,
        location: "Unassigned",
        minStock: product.minStockThreshold,
        price: product.price.toString(),
      });
    } else {
      product.inventoryItems.forEach(item => {
        productTotalQuantity += item.quantity;
        tableData.push({
          id: item.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          quantity: item.quantity,
          location: item.location.name,
          minStock: product.minStockThreshold,
          price: product.price.toString(),
        });
      });
    }

    if (productTotalQuantity === 0) {
      outOfStockCount++;
    } else if (productTotalQuantity <= product.minStockThreshold) {
      lowStockCount++;
    }
  });

  // Navigation tab bar configuration
  const tabs = [
    { id: "catalog", label: "Catalog", icon: Package },
    { id: "purchase-orders", label: "Purchase Orders", icon: ShoppingBag },
    { id: "transfers", label: "Transfers", icon: ArrowRightLeft },
    { id: "forecasting", label: "Forecasting", icon: TrendingUp },
    { id: "stock-take", label: "Stock Take", icon: ClipboardList },
    { id: "returns", label: "Returns", icon: CornerDownLeft },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Inventory Management</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Track stock levels, procurements, transfers, and inventory audits.</p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === "catalog" && (
            <>
              <Button variant="outline" className="hidden sm:flex gap-2 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-sm">
                <Download className="w-4 h-4" />
                Export Catalog
              </Button>
              <AddProductDialog />
            </>
          )}
        </div>
      </div>

      {/* Global metrics row (only relevant on general catalog dashboard) */}
      {activeTab === "catalog" && (
        <div className="grid gap-6 grid-cols-1 md:grid-cols-3">
          <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-lg transition-transform hover:-translate-y-1">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Total Products</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tracking-tight">{totalProducts}</p>
          </div>
          <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-lg border-l-4 border-l-amber-500 dark:border-l-amber-500 transition-transform hover:-translate-y-1">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Low Stock Items</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tracking-tight">{lowStockCount}</p>
          </div>
          <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-lg border-l-4 border-l-red-500 dark:border-l-red-500 transition-transform hover:-translate-y-1">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Out of Stock</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tracking-tight">{outOfStockCount}</p>
          </div>
        </div>
      )}

      {/* Tab bar header */}
      <div className="flex flex-wrap gap-2 p-1.5 border border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/30 rounded-xl backdrop-blur-xl max-w-fit shadow-inner">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={`/inventory?tab=${tab.id}`}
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

      {/* Tab content area */}
      <div className="mt-6">
        {activeTab === "catalog" && <InventoryTable initialData={tableData} />}
        {activeTab === "purchase-orders" && (
          <PurchaseOrdersTab products={products} locations={locations} suppliers={suppliers} />
        )}
        {activeTab === "transfers" && <TransfersTab products={products} locations={locations} />}
        {activeTab === "forecasting" && <ForecastingTab />}
        {activeTab === "stock-take" && <StockTakeTab products={products} locations={locations} />}
        {activeTab === "returns" && <ReturnsTab locations={locations} />}
      </div>
    </div>
  );
}
