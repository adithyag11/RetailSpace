"use client";

import { useState } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, ArrowUpDown, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";

import { EditProductDialog } from "./EditProductDialog";
import { DeleteProductButton } from "./DeleteProductButton";

export type InventoryItemProp = {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  location: string;
  minStock: number;
  price: string;
};

export function InventoryTable({ initialData = [] }: { initialData?: InventoryItemProp[] }) {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredData = initialData.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="relative w-full max-w-sm group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 group-hover:text-blue-500 transition-colors" />
          <Input 
            placeholder="Search by SKU, Name or Category..." 
            className="pl-9 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 focus-visible:ring-blue-500 transition-all shadow-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-sm gap-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Filter className="h-4 w-4" />
            Filter
          </Button>
        </div>
      </div>
      
      <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
              <TableHead className="w-[100px] text-slate-600 dark:text-slate-400">SKU</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Product Name</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Category</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Location</TableHead>
              <TableHead className="text-right text-slate-600 dark:text-slate-400">
                <Button variant="ghost" className="h-8 p-0 px-2 font-medium hover:bg-slate-200/50 dark:hover:bg-slate-700/50">
                  Quantity
                  <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead className="text-center text-slate-600 dark:text-slate-400">Status</TableHead>
              <TableHead className="text-right text-slate-600 dark:text-slate-400">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center h-24 text-slate-500 dark:text-slate-400">
                  No products found.
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((item) => {
                const isLowStock = item.quantity <= item.minStock && item.quantity > 0;
                const isCritical = item.quantity === 0;

                return (
                  <TableRow 
                    key={item.id} 
                    className={`transition-colors border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isCritical ? "bg-red-50/30 dark:bg-red-950/20" : isLowStock ? "bg-amber-50/20 dark:bg-amber-950/10" : ""}`}
                  >
                    <TableCell className="font-medium text-slate-600 dark:text-slate-400">{item.sku}</TableCell>
                    <TableCell className="font-semibold text-slate-900 dark:text-white">{item.name}</TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-300">{item.category}</TableCell>
                    <TableCell className="text-slate-500 dark:text-slate-400">{item.location}</TableCell>
                    <TableCell className={`text-right font-medium ${isCritical ? "text-red-600 dark:text-red-400" : isLowStock ? "text-amber-600 dark:text-amber-400" : "text-slate-700 dark:text-slate-300"}`}>
                      {item.quantity}
                    </TableCell>
                    <TableCell className="text-center">
                      {isCritical ? (
                        <Badge variant="destructive" className="shadow-sm">Out of Stock</Badge>
                      ) : isLowStock ? (
                        <Badge className="bg-amber-500 hover:bg-amber-600 text-white shadow-sm">Low Stock</Badge>
                      ) : (
                        <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm">In Stock</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <EditProductDialog product={{ id: item.id, name: item.name, sku: item.sku, price: item.price, minStock: item.minStock }} />
                        <DeleteProductButton id={item.id} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
        <div>Showing {filteredData.length} of {initialData.length} products</div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60">Previous</Button>
          <Button variant="outline" size="sm" className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800">Next</Button>
        </div>
      </div>
    </div>
  );
}
