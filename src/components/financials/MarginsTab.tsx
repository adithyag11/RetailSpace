"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Search, Percent, TrendingUp, DollarSign } from "lucide-react";

interface MarginsTabProps {
  productMargins: {
    id: string;
    sku: string;
    name: string;
    category: string;
    qtySold: number;
    revenue: number;
    cost: number;
    profit: number;
    margin: number;
  }[];
  categoryMargins: {
    name: string;
    qtySold: number;
    revenue: number;
    cost: number;
    profit: number;
    margin: number;
  }[];
}

export function MarginsTab({ productMargins, categoryMargins }: MarginsTabProps) {
  const [subTab, setSubTab] = useState<"products" | "categories">("products");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredProducts = productMargins.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Mini Tabs for Products / Categories */}
      <div className="flex justify-between items-center bg-slate-100 dark:bg-slate-800/40 p-1.5 rounded-xl max-w-md">
        <button
          onClick={() => {
            setSubTab("products");
            setSearchQuery("");
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
            subTab === "products"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
          }`}
        >
          Product Profitability
        </button>
        <button
          onClick={() => {
            setSubTab("categories");
            setSearchQuery("");
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
            subTab === "categories"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
          }`}
        >
          Category Profitability
        </button>
      </div>

      {subTab === "products" ? (
        <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
          <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-500" />
                <span>Product Gross Margins</span>
              </CardTitle>
              <CardDescription className="text-slate-500 dark:text-slate-400">Profitability metrics analyzed by product, sorted by highest gross profit contribution.</CardDescription>
            </div>
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search products, SKUs, categories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 rounded-lg"
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-slate-200/60 dark:border-slate-800/60">
              <Table>
                <TableHeader className="bg-slate-50/50 dark:bg-slate-950/20">
                  <TableRow>
                    <TableHead className="w-[120px]">SKU</TableHead>
                    <TableHead>Product Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Qty Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Cost Basis</TableHead>
                    <TableHead className="text-right">Gross Profit</TableHead>
                    <TableHead className="text-right">Margin %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-slate-500 dark:text-slate-400">
                        No product sales recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredProducts.map((product) => {
                      const isNegative = product.profit < 0;
                      return (
                        <TableRow key={product.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                          <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                          <TableCell className="font-medium text-slate-900 dark:text-slate-100">{product.name}</TableCell>
                          <TableCell>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {product.category}
                            </span>
                          </TableCell>
                          <TableCell className="text-right font-medium">{product.qtySold}</TableCell>
                          <TableCell className="text-right font-medium text-slate-900 dark:text-slate-100">${product.revenue.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-slate-500 dark:text-slate-400">${product.cost.toLocaleString()}</TableCell>
                          <TableCell className={`text-right font-semibold ${isNegative ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                            {isNegative ? "-" : ""}${Math.abs(product.profit).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-bold text-slate-900 dark:text-white">
                            <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-xs ${
                              product.margin >= 40 
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" 
                                : product.margin >= 20 
                                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400" 
                                : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                            }`}>
                              {product.margin}%
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
          <CardHeader>
            <CardTitle className="text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Percent className="w-5 h-5 text-blue-500" />
              <span>Category Gross Margins</span>
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400">Profitability metrics aggregated by product categories, helping identify high-performing sectors.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-slate-200/60 dark:border-slate-800/60">
              <Table>
                <TableHeader className="bg-slate-50/50 dark:bg-slate-950/20">
                  <TableRow>
                    <TableHead>Category Name</TableHead>
                    <TableHead className="text-right">Items Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Cost Basis</TableHead>
                    <TableHead className="text-right">Gross Profit</TableHead>
                    <TableHead className="text-right">Margin %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryMargins.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-10 text-slate-500 dark:text-slate-400">
                        No category sales recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    categoryMargins.map((cat) => {
                      const isNegative = cat.profit < 0;
                      return (
                        <TableRow key={cat.name} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                          <TableCell className="font-semibold text-slate-900 dark:text-slate-100">{cat.name}</TableCell>
                          <TableCell className="text-right font-medium">{cat.qtySold}</TableCell>
                          <TableCell className="text-right font-medium text-slate-900 dark:text-slate-100">${cat.revenue.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-slate-500 dark:text-slate-400">${cat.cost.toLocaleString()}</TableCell>
                          <TableCell className={`text-right font-semibold ${isNegative ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                            {isNegative ? "-" : ""}${Math.abs(cat.profit).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-bold text-slate-900 dark:text-white">
                            <span className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-md text-xs ${
                              cat.margin >= 40 
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" 
                                : cat.margin >= 20 
                                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400" 
                                : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                            }`}>
                              {cat.margin}%
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
