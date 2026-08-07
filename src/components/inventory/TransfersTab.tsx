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
  Check, 
  Truck, 
  Package, 
  XSquare, 
  ArrowRightLeft, 
  Trash2, 
  MapPin, 
  ArrowRight,
  ClipboardCheck
} from "lucide-react";
import { 
  getTransferRequests, 
  createTransferRequest, 
  approveTransferRequest, 
  markTransferInTransit, 
  receiveTransfer, 
  cancelTransferRequest 
} from "@/actions/transfer";

interface TransfersTabProps {
  products: { id: string; name: string; sku: string; price: number }[];
  locations: { id: string; name: string; type: string }[];
}

export function TransfersTab({ products, locations }: TransfersTabProps) {
  const [transfers, setTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<any | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Create Form State
  const [fromLocId, setFromLocId] = useState("");
  const [toLocId, setToLocId] = useState("");
  const [transferItems, setTransferItems] = useState<{ productId: string; quantity: number }[]>([]);

  useEffect(() => {
    fetchTransfers();
  }, []);

  const fetchTransfers = async () => {
    setLoading(true);
    const res = await getTransferRequests();
    if (res.success && res.transferRequests) {
      setTransfers(res.transferRequests);
    }
    setLoading(false);
  };

  const handleAddTransferItem = () => {
    if (products.length === 0) return;
    setTransferItems([...transferItems, { productId: products[0].id, quantity: 5 }]);
  };

  const handleRemoveTransferItem = (index: number) => {
    setTransferItems(transferItems.filter((_, i) => i !== index));
  };

  const handleUpdateTransferItem = (index: number, key: "productId" | "quantity", value: any) => {
    const updated = [...transferItems];
    if (key === "productId") {
      updated[index].productId = value;
    } else if (key === "quantity") {
      updated[index].quantity = Math.max(1, parseInt(value, 10) || 1);
    }
    setTransferItems(updated);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromLocId || !toLocId || transferItems.length === 0) return;

    if (fromLocId === toLocId) {
      alert("Source and destination locations cannot be the same!");
      return;
    }

    const res = await createTransferRequest({
      fromLocationId: fromLocId,
      toLocationId: toLocId,
      items: transferItems,
    });

    if (res.success) {
      setIsCreateOpen(false);
      setFromLocId("");
      setToLocId("");
      setTransferItems([]);
      fetchTransfers();
    } else {
      alert(res.error || "Failed to create transfer request");
    }
  };

  const handleApprove = async (id: string) => {
    const res = await approveTransferRequest(id);
    if (res.success) {
      fetchTransfers();
      setIsDetailOpen(false);
    } else {
      alert(res.error || "Failed to approve transfer request");
    }
  };

  const handleMarkInTransit = async (id: string) => {
    const res = await markTransferInTransit(id);
    if (res.success) {
      fetchTransfers();
      setIsDetailOpen(false);
    } else {
      alert(res.error || "Failed to dispatch transfer items");
    }
  };

  const handleReceive = async (id: string) => {
    const res = await receiveTransfer(id);
    if (res.success) {
      fetchTransfers();
      setIsDetailOpen(false);
    } else {
      alert(res.error || "Failed to complete transfer receipt");
    }
  };

  const handleCancel = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this transfer request?")) return;
    const res = await cancelTransferRequest(id);
    if (res.success) {
      fetchTransfers();
      setIsDetailOpen(false);
    } else {
      alert(res.error || "Failed to cancel transfer request");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "REQUESTED":
        return <Badge className="bg-slate-500 text-white">Requested</Badge>;
      case "APPROVED":
        return <Badge className="bg-sky-500 text-white">Approved</Badge>;
      case "IN_TRANSIT":
        return <Badge className="bg-amber-500 text-white animate-pulse">In Transit</Badge>;
      case "RECEIVED":
        return <Badge className="bg-emerald-500 text-white">Received</Badge>;
      case "CANCELLED":
        return <Badge className="bg-red-500 text-white">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">Inventory Transfers</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Move products securely between storage warehouses and physical retail storefronts.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger render={
            <Button className="bg-blue-600 hover:bg-blue-700 gap-2 text-white shadow-lg shadow-blue-600/20">
              <Plus className="w-4 h-4" />
              Request Transfer
            </Button>
          } />
          <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Request Stock Transfer</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateSubmit} className="space-y-6 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Source Location (From)</Label>
                  <Select value={fromLocId} onValueChange={(val) => setFromLocId(val || "")} required>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Source" />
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
                  <Label>Destination Location (To)</Label>
                  <Select value={toLocId} onValueChange={(val) => setToLocId(val || "")} required>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Destination" />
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
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Select Products to Transfer</Label>
                  <Button type="button" variant="outline" size="sm" onClick={handleAddTransferItem}>
                    Add Product
                  </Button>
                </div>

                {transferItems.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 text-sm">
                    No products selected yet.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                    {transferItems.map((item, index) => (
                      <div key={index} className="flex gap-3 items-end bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex-1 space-y-1">
                          <Label className="text-xs">Product</Label>
                          <Select 
                            value={item.productId} 
                            onValueChange={(val) => handleUpdateTransferItem(index, "productId", val)}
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
                        <div className="w-32 space-y-1">
                          <Label className="text-xs">Quantity</Label>
                          <Input 
                            type="number" 
                            min="1" 
                            className="h-9"
                            value={item.quantity} 
                            onChange={(e) => handleUpdateTransferItem(index, "quantity", e.target.value)}
                            required 
                          />
                        </div>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                          onClick={() => handleRemoveTransferItem(index)}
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
                <Button type="submit" disabled={transferItems.length === 0} className="bg-blue-600 hover:bg-blue-700 text-white">
                  Submit Request
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 animate-pulse">Loading transfers...</div>
      ) : transfers.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
          No inventory transfers found.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                <TableHead>Transfer ID</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Total Products</TableHead>
                <TableHead>Requested By</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.map((tr) => (
                <TableRow key={tr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-800/60">
                  <TableCell className="font-mono font-medium text-slate-600 dark:text-slate-400">
                    TR-{tr.id.slice(0, 8).toUpperCase()}
                  </TableCell>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-900 dark:text-white font-semibold">{tr.fromLocation.name}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-900 dark:text-white font-semibold">{tr.toLocation.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-600 dark:text-slate-300">
                    {tr.items.length} product(s) ({tr.items.reduce((sum: number, i: any) => sum + i.quantity, 0)} items)
                  </TableCell>
                  <TableCell className="text-slate-500">
                    {tr.requestedBy.name}
                  </TableCell>
                  <TableCell className="text-center">
                    {getStatusBadge(tr.status)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end items-center gap-1.5">
                      <Button 
                        variant="ghost" 
                        size="icon-sm"
                        onClick={() => { setSelectedTransfer(tr); setIsDetailOpen(true); }}
                        title="View Details"
                      >
                        <Eye className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                      </Button>

                      {tr.status === "REQUESTED" && (
                        <>
                          <Button 
                            variant="ghost" 
                            size="icon-sm"
                            className="text-blue-500 hover:text-blue-600"
                            onClick={() => handleApprove(tr.id)}
                            title="Approve Request"
                          >
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon-sm"
                            className="text-red-500 hover:text-red-600"
                            onClick={() => handleCancel(tr.id)}
                            title="Cancel Request"
                          >
                            <XSquare className="w-4 h-4" />
                          </Button>
                        </>
                      )}

                      {tr.status === "APPROVED" && (
                        <>
                          <Button 
                            variant="ghost" 
                            size="icon-sm"
                            className="text-amber-500 hover:text-amber-600"
                            onClick={() => handleMarkInTransit(tr.id)}
                            title="Ship / Mark In Transit"
                          >
                            <Truck className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon-sm"
                            className="text-red-500 hover:text-red-600"
                            onClick={() => handleCancel(tr.id)}
                            title="Cancel"
                          >
                            <XSquare className="w-4 h-4" />
                          </Button>
                        </>
                      )}

                      {tr.status === "IN_TRANSIT" && (
                        <Button 
                          variant="ghost" 
                          size="icon-sm"
                          className="text-emerald-500 hover:text-emerald-600"
                          onClick={() => handleReceive(tr.id)}
                          title="Complete / Receive Stock"
                        >
                          <Package className="w-4 h-4" />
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

      {/* Transfer Details Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="sm:max-w-[500px]">
          {selectedTransfer && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <DialogTitle className="flex items-center gap-2">
                    <ArrowRightLeft className="w-5 h-5 text-blue-500" />
                    Transfer TR-{selectedTransfer.id.slice(0, 8).toUpperCase()}
                  </DialogTitle>
                  {getStatusBadge(selectedTransfer.status)}
                </div>
              </DialogHeader>
              <div className="space-y-5 mt-4">
                {/* Route block */}
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/50">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Source (From)</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {selectedTransfer.fromLocation.name}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                    <div className="space-y-1 text-right">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Destination (To)</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-end gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {selectedTransfer.toLocation.name}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-slate-200/60 dark:border-slate-800/60 mt-3 pt-3 grid grid-cols-2 text-xs text-slate-500">
                    <div>Requested: <span className="font-semibold text-slate-700 dark:text-slate-300">{selectedTransfer.requestedBy.name}</span></div>
                    <div className="text-right">Approved: <span className="font-semibold text-slate-700 dark:text-slate-300">{selectedTransfer.approvedBy?.name || "Pending"}</span></div>
                  </div>
                </div>

                {/* Items list */}
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">Transfer Items</h4>
                  <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 dark:bg-slate-900 hover:bg-transparent">
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right">Quantity</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedTransfer.items.map((item: any) => (
                          <TableRow key={item.id} className="border-slate-200/60 dark:border-slate-800/60">
                            <TableCell className="font-semibold text-slate-800 dark:text-slate-200">
                              {item.product.name}
                              <span className="block text-[10px] font-mono text-slate-400 mt-0.5">{item.product.sku}</span>
                            </TableCell>
                            <TableCell className="text-right font-semibold">{item.quantity}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Action buttons inside details */}
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Close</Button>
                  
                  {selectedTransfer.status === "REQUESTED" && (
                    <>
                      <Button variant="destructive" onClick={() => handleCancel(selectedTransfer.id)}>
                        Cancel Request
                      </Button>
                      <Button className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => handleApprove(selectedTransfer.id)}>
                        Approve Request
                      </Button>
                    </>
                  )}

                  {selectedTransfer.status === "APPROVED" && (
                    <>
                      <Button variant="destructive" onClick={() => handleCancel(selectedTransfer.id)}>
                        Cancel Request
                      </Button>
                      <Button className="bg-amber-600 hover:bg-amber-700 text-white flex gap-1.5" onClick={() => handleMarkInTransit(selectedTransfer.id)}>
                        <Truck className="w-4 h-4" />
                        Ship Items
                      </Button>
                    </>
                  )}

                  {selectedTransfer.status === "IN_TRANSIT" && (
                    <Button className="bg-emerald-600 hover:bg-emerald-700 text-white flex gap-1.5" onClick={() => handleReceive(selectedTransfer.id)}>
                      <ClipboardCheck className="w-4 h-4" />
                      Arrived / Receive Stock
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
