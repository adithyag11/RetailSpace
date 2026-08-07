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
  Plus, 
  Eye, 
  Send, 
  XSquare, 
  PackageCheck, 
  Calendar, 
  Trash2, 
  FileText,
  User,
  Clock,
  Coins
} from "lucide-react";
import { 
  getPurchaseOrders, 
  createPurchaseOrder, 
  sendPurchaseOrder, 
  cancelPurchaseOrder, 
  receiveGoods 
} from "@/actions/purchaseOrder";

interface PurchaseOrdersTabProps {
  products: { id: string; name: string; sku: string; price: number }[];
  locations: { id: string; name: string; type: string }[];
  suppliers: { id: string; name: string }[];
}

export function PurchaseOrdersTab({ products, locations, suppliers }: PurchaseOrdersTabProps) {
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Dialog Open States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  
  // Create PO Form State
  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [poItems, setPoItems] = useState<{ productId: string; quantity: number; unitCost: number }[]>([]);

  // Receive Goods Form State
  const [receiveLocationId, setReceiveLocationId] = useState("");
  const [receiveNotes, setReceiveNotes] = useState("");
  const [receiveQtys, setReceiveQtys] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchPurchaseOrders();
  }, []);

  const fetchPurchaseOrders = async () => {
    setLoading(true);
    const res = await getPurchaseOrders();
    if (res.success && res.purchaseOrders) {
      setPurchaseOrders(res.purchaseOrders);
    }
    setLoading(false);
  };

  const handleAddPOItem = () => {
    if (products.length === 0) return;
    setPoItems([...poItems, { productId: products[0].id, quantity: 1, unitCost: 10 }]);
  };

  const handleRemovePOItem = (index: number) => {
    setPoItems(poItems.filter((_, i) => i !== index));
  };

  const handleUpdatePOItem = (index: number, key: "productId" | "quantity" | "unitCost", value: any) => {
    const updated = [...poItems];
    if (key === "productId") {
      updated[index].productId = value;
    } else if (key === "quantity") {
      updated[index].quantity = Math.max(1, parseInt(value, 10) || 1);
    } else if (key === "unitCost") {
      updated[index].unitCost = Math.max(0, parseFloat(value) || 0);
    }
    setPoItems(updated);
  };

  const handleCreatePOSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || poItems.length === 0) return;

    const res = await createPurchaseOrder({
      supplierId,
      expectedDeliveryDate: expectedDate ? new Date(expectedDate) : undefined,
      items: poItems,
    });

    if (res.success) {
      setIsCreateOpen(false);
      setSupplierId("");
      setExpectedDate("");
      setPoItems([]);
      fetchPurchaseOrders();
    } else {
      alert(res.error || "Failed to create Purchase Order");
    }
  };

  const handleSendPO = async (poId: string) => {
    if (!confirm("Are you sure you want to send this purchase order to the supplier?")) return;
    const res = await sendPurchaseOrder(poId);
    if (res.success) {
      fetchPurchaseOrders();
      if (selectedPO?.id === poId) setIsDetailOpen(false);
    } else {
      alert(res.error || "Failed to send PO");
    }
  };

  const handleCancelPO = async (poId: string) => {
    if (!confirm("Are you sure you want to cancel this purchase order?")) return;
    const res = await cancelPurchaseOrder(poId);
    if (res.success) {
      fetchPurchaseOrders();
      if (selectedPO?.id === poId) setIsDetailOpen(false);
    } else {
      alert(res.error || "Failed to cancel PO");
    }
  };

  const openReceiveDialog = (po: any) => {
    setSelectedPO(po);
    setReceiveLocationId(locations[0]?.id || "");
    setReceiveNotes("");
    
    // Pre-populate quantities to receive with remaining qty needed
    const qtys: Record<string, number> = {};
    po.items.forEach((item: any) => {
      // Calculate received so far
      const received = po.goodsReceipts?.reduce((sum: number, gr: any) => {
        const matchingItem = gr.items.find((gri: any) => gri.productId === item.productId);
        return sum + (matchingItem ? matchingItem.quantityReceived : 0);
      }, 0) || 0;
      
      const remaining = Math.max(0, item.quantity - received);
      qtys[item.productId] = remaining;
    });
    
    setReceiveQtys(qtys);
    setIsReceiveOpen(true);
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPO || !receiveLocationId) return;

    const items = Object.entries(receiveQtys).map(([productId, quantityReceived]) => ({
      productId,
      quantityReceived,
    }));

    const res = await receiveGoods({
      purchaseOrderId: selectedPO.id,
      locationId: receiveLocationId,
      notes: receiveNotes,
      items,
    });

    if (res.success) {
      setIsReceiveOpen(false);
      setIsDetailOpen(false);
      fetchPurchaseOrders();
    } else {
      alert(res.error || "Failed to receive goods");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "DRAFT":
        return <Badge className="bg-slate-500 text-white">Draft</Badge>;
      case "SENT":
        return <Badge className="bg-blue-500 text-white animate-pulse">Sent</Badge>;
      case "PARTIALLY_RECEIVED":
        return <Badge className="bg-amber-500 text-white">Partially Received</Badge>;
      case "COMPLETED":
        return <Badge className="bg-emerald-500 text-white">Completed</Badge>;
      case "CANCELLED":
        return <Badge className="bg-red-500 text-white">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const calculatePOTotal = (po: any) => {
    return po.items.reduce((sum: number, item: any) => sum + (item.quantity * item.unitCost), 0).toFixed(2);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">Purchase Orders</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Order inventory from suppliers and check goods receipts.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger render={
            <Button className="bg-blue-600 hover:bg-blue-700 gap-2 text-white shadow-lg shadow-blue-600/20">
              <Plus className="w-4 h-4" />
              New Purchase Order
            </Button>
          } />
          <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Purchase Order</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreatePOSubmit} className="space-y-6 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Supplier</Label>
                  <Select value={supplierId} onValueChange={(val) => setSupplierId(val || "")} required>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Supplier" />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Expected Delivery Date</Label>
                  <Input 
                    type="date" 
                    value={expectedDate} 
                    onChange={(e) => setExpectedDate(e.target.value)} 
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-semibold">Items List</Label>
                  <Button type="button" variant="outline" size="sm" onClick={handleAddPOItem}>
                    Add Item
                  </Button>
                </div>

                {poItems.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 text-sm">
                    No items added yet. Click "Add Item" to add products to this order.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
                    {poItems.map((item, index) => (
                      <div key={index} className="flex gap-3 items-end bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex-1 space-y-1">
                          <Label className="text-xs">Product</Label>
                          <Select 
                            value={item.productId} 
                            onValueChange={(val) => handleUpdatePOItem(index, "productId", val)}
                          >
                            <SelectTrigger className="w-full h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {products.map((p) => (
                                <SelectItem key={p.id} value={p.id}>{p.name} ({p.sku})</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="w-24 space-y-1">
                          <Label className="text-xs">Qty</Label>
                          <Input 
                            type="number" 
                            min="1" 
                            className="h-9"
                            value={item.quantity} 
                            onChange={(e) => handleUpdatePOItem(index, "quantity", e.target.value)}
                            required 
                          />
                        </div>
                        <div className="w-28 space-y-1">
                          <Label className="text-xs">Unit Cost ($)</Label>
                          <Input 
                            type="number" 
                            step="0.01" 
                            min="0"
                            className="h-9"
                            value={item.unitCost} 
                            onChange={(e) => handleUpdatePOItem(index, "unitCost", e.target.value)}
                            required 
                          />
                        </div>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                          onClick={() => handleRemovePOItem(index)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={poItems.length === 0} className="bg-blue-600 hover:bg-blue-700 text-white">
                  Save Draft
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 animate-pulse">Loading purchase orders...</div>
      ) : purchaseOrders.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
          No purchase orders found.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                <TableHead>PO Number</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Expected Delivery</TableHead>
                <TableHead className="text-right">Total Amount</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchaseOrders.map((po) => (
                <TableRow key={po.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-800/60">
                  <TableCell className="font-mono font-medium text-slate-600 dark:text-slate-400">
                    PO-{po.id.slice(0, 8).toUpperCase()}
                  </TableCell>
                  <TableCell className="font-semibold text-slate-900 dark:text-white">
                    {po.supplier.name}
                  </TableCell>
                  <TableCell className="text-slate-500">
                    {po.expectedDeliveryDate 
                      ? new Date(po.expectedDeliveryDate).toLocaleDateString() 
                      : "Not specified"}
                  </TableCell>
                  <TableCell className="text-right font-medium text-slate-900 dark:text-white">
                    ${calculatePOTotal(po)}
                  </TableCell>
                  <TableCell className="text-center">
                    {getStatusBadge(po.status)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end items-center gap-1.5">
                      <Button 
                        variant="ghost" 
                        size="icon-sm"
                        onClick={() => { setSelectedPO(po); setIsDetailOpen(true); }}
                        title="View Details"
                      >
                        <Eye className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                      </Button>
                      
                      {po.status === "DRAFT" && (
                        <Button 
                          variant="ghost" 
                          size="icon-sm"
                          className="text-blue-500 hover:text-blue-600"
                          onClick={() => handleSendPO(po.id)}
                          title="Send PO"
                        >
                          <Send className="w-4 h-4" />
                        </Button>
                      )}

                      {(po.status === "SENT" || po.status === "PARTIALLY_RECEIVED") && (
                        <Button 
                          variant="ghost" 
                          size="icon-sm"
                          className="text-emerald-500 hover:text-emerald-600"
                          onClick={() => openReceiveDialog(po)}
                          title="Receive Goods"
                        >
                          <PackageCheck className="w-4 h-4" />
                        </Button>
                      )}

                      {po.status !== "COMPLETED" && po.status !== "CANCELLED" && (
                        <Button 
                          variant="ghost" 
                          size="icon-sm"
                          className="text-red-500 hover:text-red-600"
                          onClick={() => handleCancelPO(po.id)}
                          title="Cancel PO"
                        >
                          <XSquare className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* PO Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
          {selectedPO && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <DialogTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-blue-500" />
                    Purchase Order PO-{selectedPO.id.slice(0, 8).toUpperCase()}
                  </DialogTitle>
                  {getStatusBadge(selectedPO.status)}
                </div>
              </DialogHeader>
              <div className="space-y-6 mt-4">
                {/* Info block */}
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/50">
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Supplier</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedPO.supplier.name}</span>
                    <span className="text-xs text-slate-500 block">{selectedPO.supplier.contactEmail}</span>
                  </div>
                  <div className="space-y-1 text-right">
                    <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Expected Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-end gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {selectedPO.expectedDeliveryDate ? new Date(selectedPO.expectedDeliveryDate).toLocaleDateString() : "TBD"}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-1">Lead Time: {selectedPO.supplier.leadTimeDays} days</span>
                  </div>
                </div>

                {/* Items list */}
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">Ordered Items</h4>
                  <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 dark:bg-slate-900 hover:bg-transparent">
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right">Qty Ordered</TableHead>
                          <TableHead className="text-right">Qty Received</TableHead>
                          <TableHead className="text-right">Unit Cost</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedPO.items.map((item: any) => {
                          const received = selectedPO.goodsReceipts?.reduce((sum: number, gr: any) => {
                            const match = gr.items.find((gri: any) => gri.productId === item.productId);
                            return sum + (match ? match.quantityReceived : 0);
                          }, 0) || 0;
                          
                          return (
                            <TableRow key={item.id} className="border-slate-200/60 dark:border-slate-800/60">
                              <TableCell className="font-semibold text-slate-800 dark:text-slate-200">
                                {item.product.name}
                                <span className="block text-[11px] font-mono text-slate-400 mt-0.5">{item.product.sku}</span>
                              </TableCell>
                              <TableCell className="text-right font-medium">{item.quantity}</TableCell>
                              <TableCell className={`text-right font-semibold ${received === item.quantity ? "text-emerald-500" : "text-amber-500"}`}>
                                {received}
                              </TableCell>
                              <TableCell className="text-right">${item.unitCost.toFixed(2)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Goods Receipts */}
                {selectedPO.goodsReceipts && selectedPO.goodsReceipts.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">Goods Receipts History</h4>
                    <div className="space-y-3">
                      {selectedPO.goodsReceipts.map((gr: any) => (
                        <div key={gr.id} className="bg-slate-50/50 dark:bg-slate-900/30 p-3 rounded-xl border border-slate-200/40 dark:border-slate-800/40 space-y-2 text-xs">
                          <div className="flex items-center justify-between font-medium">
                            <span className="flex items-center gap-1.5 text-slate-500">
                              <Clock className="w-3.5 h-3.5" />
                              {new Date(gr.receivedAt).toLocaleString()}
                            </span>
                            <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {gr.receivedBy.name}
                            </span>
                          </div>
                          {gr.notes && <p className="text-slate-600 dark:text-slate-400 italic">"{gr.notes}"</p>}
                          <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                            {gr.items.map((gri: any) => {
                              const prod = selectedPO.items.find((i: any) => i.productId === gri.productId)?.product;
                              return (
                                <Badge key={gri.id} variant="outline" className="bg-white dark:bg-slate-900">
                                  {prod?.name || "Product"}: +{gri.quantityReceived}
                                </Badge>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions at bottom of details */}
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Close</Button>
                  
                  {selectedPO.status === "DRAFT" && (
                    <Button className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => handleSendPO(selectedPO.id)}>
                      Send Purchase Order
                    </Button>
                  )}

                  {(selectedPO.status === "SENT" || selectedPO.status === "PARTIALLY_RECEIVED") && (
                    <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => openReceiveDialog(selectedPO)}>
                      Receive Shipment
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Receive Goods Dialog */}
      <Dialog open={isReceiveOpen} onOpenChange={setIsReceiveOpen}>
        <DialogContent className="sm:max-w-[500px]">
          {selectedPO && (
            <>
              <DialogHeader>
                <DialogTitle>Receive Goods: PO-{selectedPO.id.slice(0, 8).toUpperCase()}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleReceiveSubmit} className="space-y-5 mt-4">
                <div className="space-y-2">
                  <Label>Destination Location</Label>
                  <Select value={receiveLocationId} onValueChange={(val) => setReceiveLocationId(val || "")} required>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Destination Location" />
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

                <div className="space-y-2">
                  <Label>Notes / Observations</Label>
                  <Input 
                    placeholder="e.g. Received intact, carton minor damage" 
                    value={receiveNotes}
                    onChange={(e) => setReceiveNotes(e.target.value)}
                  />
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-semibold block">Record Quantities Received</Label>
                  <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                    {selectedPO.items.map((item: any) => {
                      const received = selectedPO.goodsReceipts?.reduce((sum: number, gr: any) => {
                        const match = gr.items.find((gri: any) => gri.productId === item.productId);
                        return sum + (match ? match.quantityReceived : 0);
                      }, 0) || 0;
                      
                      const maxRemaining = item.quantity - received;
                      
                      return (
                        <div key={item.id} className="flex items-center justify-between bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200/50 dark:border-slate-800/50 gap-4">
                          <div className="flex-1">
                            <span className="font-semibold block text-slate-800 dark:text-slate-200 text-xs">{item.product.name}</span>
                            <span className="text-[10px] text-slate-400 block font-mono">Ordered: {item.quantity} (Pending: {maxRemaining})</span>
                          </div>
                          <div className="w-24">
                            <Input 
                              type="number" 
                              min="0"
                              max={maxRemaining}
                              className="h-8 text-center text-xs"
                              value={receiveQtys[item.productId] ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, Math.min(maxRemaining, parseInt(e.target.value, 10) || 0));
                                setReceiveQtys({ ...receiveQtys, [item.productId]: val });
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsReceiveOpen(false)}>Cancel</Button>
                  <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                    Submit Goods Receipt
                  </Button>
                </div>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
