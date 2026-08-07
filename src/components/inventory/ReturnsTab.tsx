"use client";

import { useState, useEffect } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  CornerDownLeft, 
  Search, 
  Calendar, 
  DollarSign, 
  AlertCircle, 
  Receipt,
  User,
  ClipboardList,
  Check
} from "lucide-react";
import { getReturns, createReturn, findSaleForReturn } from "@/actions/returns";

interface ReturnsTabProps {
  locations: { id: string; name: string; type: string }[];
}

export function ReturnsTab({ locations }: ReturnsTabProps) {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog States
  const [isOpen, setIsOpen] = useState(false);
  const [searchInvoiceId, setSearchInvoiceId] = useState("");
  const [searching, setSearching] = useState(false);
  const [foundSale, setFoundSale] = useState<any | null>(null);

  // Return Form State
  const [refundAmount, setRefundAmount] = useState(0);
  const [reason, setReason] = useState("");
  const [restockLocationId, setRestockLocationId] = useState("");
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [restockToggles, setRestockToggles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchReturns();
  }, []);

  const fetchReturns = async () => {
    setLoading(true);
    const res = await getReturns();
    if (res.success && res.returns) {
      setReturns(res.returns);
    }
    setLoading(false);
  };

  const handleSearchInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInvoiceId.trim()) return;

    setSearching(true);
    const res = await findSaleForReturn(searchInvoiceId.trim());
    setSearching(false);

    if (res.success && res.sale) {
      setFoundSale(res.sale);
      setRefundAmount(0);
      setReason("");
      setRestockLocationId(locations[0]?.id || "");
      
      // Initialize return quantities and restock toggles
      const qtys: Record<string, number> = {};
      const toggles: Record<string, boolean> = {};
      
      res.sale.items.forEach((item: any) => {
        qtys[item.productId] = 0;
        toggles[item.productId] = true;
      });
      
      setReturnQtys(qtys);
      setRestockToggles(toggles);
    } else {
      alert("Invoice not found. Please verify the ID.");
      setFoundSale(null);
    }
  };

  // Recalculate refund amount when return quantities change
  useEffect(() => {
    if (!foundSale) return;
    
    let sum = 0;
    foundSale.items.forEach((item: any) => {
      const qty = returnQtys[item.productId] || 0;
      sum += qty * item.unitPrice;
    });
    
    setRefundAmount(parseFloat(sum.toFixed(2)));
  }, [returnQtys, foundSale]);

  const handleQtyChange = (productId: string, val: number, maxQty: number) => {
    const qty = Math.max(0, Math.min(maxQty, val));
    setReturnQtys({ ...returnQtys, [productId]: qty });
  };

  const handleToggleRestock = (productId: string) => {
    setRestockToggles({ ...restockToggles, [productId]: !restockToggles[productId] });
  };

  const handleProcessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundSale) return;

    const itemsToReturn = Object.entries(returnQtys)
      .map(([productId, quantity]) => ({
        productId,
        quantity,
        restoreToInventory: restockToggles[productId] ?? true,
      }))
      .filter((i) => i.quantity > 0);

    if (itemsToReturn.length === 0) {
      alert("Please specify at least one product with a return quantity greater than 0.");
      return;
    }

    const needsLocation = itemsToReturn.some((i) => i.restoreToInventory);

    const res = await createReturn({
      saleId: foundSale.id,
      refundAmount,
      reason,
      locationId: needsLocation ? restockLocationId : undefined,
      items: itemsToReturn,
    });

    if (res.success) {
      alert("Return processed successfully!");
      setIsOpen(false);
      setFoundSale(null);
      setSearchInvoiceId("");
      fetchReturns();
    } else {
      alert(res.error || "Failed to process return");
    }
  };

  // Helper to compute already returned quantities
  const getReturnedQty = (sale: any, productId: string) => {
    if (!sale.returns) return 0;
    return sale.returns.reduce((sum: number, ret: any) => {
      const item = ret.items.find((ri: any) => ri.productId === productId);
      return sum + (item ? item.quantity : 0);
    }, 0);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">Customer Returns & Refunds</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Log customer returns, calculate refunds, and restore items back into stock locations.</p>
        </div>
        <Dialog open={isOpen} onOpenChange={(o) => { setIsOpen(o); if (!o) setFoundSale(null); }}>
          <DialogTrigger render={
            <Button className="bg-blue-600 hover:bg-blue-700 gap-2 text-white shadow-lg shadow-blue-600/20">
              <CornerDownLeft className="w-4 h-4" />
              Process New Return
            </Button>
          } />
          <DialogContent className="sm:max-w-[550px] max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Customer Return Invoice Lookup</DialogTitle>
            </DialogHeader>

            {!foundSale ? (
              <form onSubmit={handleSearchInvoice} className="space-y-4 mt-2">
                <div className="space-y-2">
                  <Label>Invoice / Sale ID</Label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Enter the Sale ID (e.g. uuid-format)" 
                      value={searchInvoiceId}
                      onChange={(e) => setSearchInvoiceId(e.target.value)}
                      required
                      className="flex-1"
                    />
                    <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white" disabled={searching}>
                      {searching ? "Searching..." : <Search className="w-4 h-4" />}
                    </Button>
                  </div>
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Enter the exact receipt sale invoice ID to search.
                  </span>
                </div>
              </form>
            ) : (
              <form onSubmit={handleProcessSubmit} className="space-y-5 mt-4">
                {/* Sale info header */}
                <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/50 p-4 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span className="flex items-center gap-1 text-slate-500">
                      <Receipt className="w-3.5 h-3.5" />
                      Invoice: {foundSale.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      Customer: {foundSale.customerName || "Walk-in"}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200/60 dark:border-slate-800/60 pt-2 text-slate-500">
                    <span>Date: {new Date(foundSale.createdAt).toLocaleDateString()}</span>
                    <span>Total Paid: <strong className="text-slate-800 dark:text-white">${foundSale.totalAmount.toFixed(2)}</strong></span>
                  </div>
                </div>

                {/* Items to return counts */}
                <div className="space-y-3">
                  <Label className="text-sm font-semibold">Select Quantities to Return</Label>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {foundSale.items.map((item: any) => {
                      const returnedQty = getReturnedQty(foundSale, item.productId);
                      const maxRemaining = item.quantity - returnedQty;
                      
                      return (
                        <div key={item.id} className="bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800/60 text-xs space-y-2">
                          <div className="flex items-center justify-between font-semibold">
                            <span>{item.product.name}</span>
                            <span className="text-slate-400 text-[10px]">Price: ${item.unitPrice.toFixed(2)}</span>
                          </div>
                          
                          <div className="flex items-center justify-between pt-1 gap-4">
                            <span className="text-[10px] text-slate-500 font-medium">
                              Purchased: {item.quantity} {returnedQty > 0 && `(Returned: ${returnedQty})`}
                            </span>
                            
                            <div className="flex items-center gap-3">
                              {maxRemaining > 0 ? (
                                <>
                                  <div className="flex items-center gap-1.5">
                                    <Label className="text-[10px] text-slate-400">Return Qty:</Label>
                                    <Input 
                                      type="number" 
                                      min="0"
                                      max={maxRemaining}
                                      className="h-8 w-16 text-center text-xs font-semibold"
                                      value={returnQtys[item.productId] ?? 0}
                                      onChange={(e) => handleQtyChange(item.productId, parseInt(e.target.value, 10) || 0, maxRemaining)}
                                    />
                                  </div>
                                  <button 
                                    type="button"
                                    onClick={() => handleToggleRestock(item.productId)}
                                    className={`px-2 py-1 rounded-md text-[10px] font-semibold border flex items-center gap-1 transition-all ${restockToggles[item.productId] ? 'bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-950/20 dark:border-emerald-900/30' : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-900'}`}
                                  >
                                    {restockToggles[item.productId] && <Check className="w-3 h-3" />}
                                    Restock
                                  </button>
                                </>
                              ) : (
                                <Badge className="bg-red-500 text-white text-[10px]">Fully Returned</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Restock Location selector */}
                {Object.entries(returnQtys).some(([pId, qty]) => qty > 0 && restockToggles[pId]) && (
                  <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                    <Label>Restock Storage Location</Label>
                    <Select value={restockLocationId} onValueChange={(val) => setRestockLocationId(val || "")} required>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select Storage Location" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.map((loc) => (
                          <SelectItem key={loc.id} value={loc.id}>
                            {loc.name} ({loc.type})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Refund total and reason details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>Refund Amount ($)</Label>
                    <div className="relative">
                      <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input 
                        type="number"
                        step="0.01"
                        min="0"
                        className="pl-8 font-bold"
                        value={refundAmount}
                        onChange={(e) => setRefundAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Reason for Return</Label>
                    <Input 
                      placeholder="e.g. Defective, Wrong item size" 
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setFoundSale(null)}>Back</Button>
                  <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white shadow-md">
                    Process Refund & Return
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 animate-pulse">Loading returns history...</div>
      ) : returns.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
          No return logs found.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                <TableHead>Return Date</TableHead>
                <TableHead>Original Invoice</TableHead>
                <TableHead>Returned Items</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Refund Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {returns.map((ret) => (
                <TableRow key={ret.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-800/60">
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold">{new Date(ret.createdAt).toLocaleDateString()}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                      {new Date(ret.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500">
                    SALE-{ret.saleId.slice(0, 8).toUpperCase()}
                  </TableCell>
                  <TableCell className="text-slate-800 dark:text-slate-200 font-medium max-w-xs truncate">
                    {ret.items.map((ri: any) => `${ri.product.name} (x${ri.quantity})`).join(", ")}
                  </TableCell>
                  <TableCell className="text-slate-500 italic">
                    {ret.reason || "Not specified"}
                  </TableCell>
                  <TableCell className="text-right font-extrabold text-slate-950 dark:text-white">
                    -${ret.refundAmount.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
