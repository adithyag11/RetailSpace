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
import { 
  Play, 
  Save, 
  CheckCircle, 
  Trash2, 
  Search, 
  ListTodo,
  Calendar,
  AlertTriangle,
  History,
  TrendingDown,
  Check
} from "lucide-react";
import { 
  getStockCountSessions, 
  getActiveStockCountSession, 
  startStockCountSession, 
  updateStockCountItems, 
  completeStockCountSession, 
  abandonStockCountSession 
} from "@/actions/stockTake";

interface StockTakeTabProps {
  products: { id: string; name: string; sku: string }[];
  locations: { id: string; name: string; type: string }[];
}

export function StockTakeTab({ products, locations }: StockTakeTabProps) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Active session state
  const [activeLocationId, setActiveLocationId] = useState("");
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [savingProgress, setSavingProgress] = useState(false);
  const [submittingCount, setSubmittingCount] = useState(false);
  const [activeTab, setActiveTab] = useState<"active" | "history">("active");
  const [filterQuery, setFilterQuery] = useState("");

  useEffect(() => {
    fetchSessions();
    if (locations.length > 0) {
      setActiveLocationId(locations[0].id);
      checkActiveSession(locations[0].id);
    }
  }, []);

  const fetchSessions = async () => {
    setLoading(true);
    const res = await getStockCountSessions();
    if (res.success && res.sessions) {
      setSessions(res.sessions);
    }
    setLoading(false);
  };

  const checkActiveSession = async (locationId: string) => {
    const res = await getActiveStockCountSession(locationId);
    if (res.success && res.session) {
      setActiveSession(res.session);
      // Initialize counts
      const countsMap: Record<string, number> = {};
      res.session.items.forEach((item: any) => {
        countsMap[item.productId] = item.actualQuantity;
      });
      setCounts(countsMap);
    } else {
      setActiveSession(null);
      setCounts({});
    }
  };

  const handleLocationChange = (val: string) => {
    setActiveLocationId(val);
    checkActiveSession(val);
  };

  const handleStartSession = async () => {
    if (!activeLocationId) return;
    const res = await startStockCountSession(activeLocationId);
    if (res.success) {
      checkActiveSession(activeLocationId);
      fetchSessions();
    } else {
      alert(res.error || "Failed to start stock take session");
    }
  };

  const handleQtyChange = (productId: string, val: number) => {
    setCounts({ ...counts, [productId]: Math.max(0, val) });
  };

  const handleSaveProgress = async () => {
    if (!activeSession) return;
    setSavingProgress(true);
    
    const items = Object.entries(counts).map(([productId, actualQuantity]) => ({
      productId,
      actualQuantity,
    }));

    const res = await updateStockCountItems(activeSession.id, items);
    if (res.success) {
      alert("Counts saved successfully!");
      checkActiveSession(activeLocationId);
    } else {
      alert(res.error || "Failed to save progress");
    }
    setSavingProgress(false);
  };

  const handleCompleteSession = async () => {
    if (!activeSession) return;
    if (!confirm("Are you sure you want to complete this stock count? Inventory levels in the database will be adjusted to match your actual counts.")) return;
    
    setSubmittingCount(true);
    const items = Object.entries(counts).map(([productId, actualQuantity]) => ({
      productId,
      actualQuantity,
    }));

    const res = await completeStockCountSession(activeSession.id, items);
    if (res.success) {
      alert("Stock count session completed. Inventory levels updated!");
      setActiveSession(null);
      setCounts({});
      fetchSessions();
    } else {
      alert(res.error || "Failed to complete audit");
    }
    setSubmittingCount(false);
  };

  const handleAbandonSession = async () => {
    if (!activeSession) return;
    if (!confirm("Are you sure you want to abandon this session? All changes will be lost and inventory will not be modified.")) return;

    const res = await abandonStockCountSession(activeSession.id);
    if (res.success) {
      alert("Session abandoned.");
      setActiveSession(null);
      setCounts({});
      fetchSessions();
    } else {
      alert(res.error || "Failed to abandon session");
    }
  };

  const getSessionStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return <Badge className="bg-blue-500 text-white animate-pulse">Counting</Badge>;
      case "COMPLETED":
        return <Badge className="bg-emerald-500 text-white">Completed</Badge>;
      case "ABANDONED":
        return <Badge className="bg-red-500 text-white">Abandoned</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getVarianceBadge = (expected: number, actual: number) => {
    const diff = actual - expected;
    if (diff === 0) {
      return <Badge className="bg-emerald-500 hover:bg-emerald-500 text-white">Matched (0)</Badge>;
    }
    return (
      <Badge className={diff > 0 ? "bg-blue-500 text-white" : "bg-red-500 text-white"}>
        {diff > 0 ? `+${diff}` : diff}
      </Badge>
    );
  };

  const activeFilteredItems = activeSession?.items.filter((item: any) =>
    item.product.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
    item.product.sku.toLowerCase().includes(filterQuery.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      {/* Header and Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">Stock Take & Inventory Audits</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">Audit physical stock counts vs expected database counts.</p>
        </div>
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl self-start sm:self-center border border-slate-200/40 dark:border-slate-800/40">
          <Button 
            variant={activeTab === "active" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("active")}
            className="rounded-lg text-xs"
          >
            <ListTodo className="w-3.5 h-3.5 mr-1" />
            Active Session
          </Button>
          <Button 
            variant={activeTab === "history" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("history")}
            className="rounded-lg text-xs"
          >
            <History className="w-3.5 h-3.5 mr-1" />
            Audit History ({sessions.length})
          </Button>
        </div>
      </div>

      {activeTab === "active" ? (
        <div className="space-y-6">
          {/* Active Workspace */}
          <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
              <div className="space-y-2 flex-1 w-full max-w-sm">
                <Label>Select Location to Audit</Label>
                <Select value={activeLocationId} onValueChange={(val) => handleLocationChange(val || "")}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Audit Location" />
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

              {!activeSession && (
                <Button 
                  onClick={handleStartSession} 
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-lg shadow-blue-600/20"
                >
                  <Play className="w-4 h-4" />
                  Start Audit Session
                </Button>
              )}
            </div>

            {activeSession ? (
              <div className="space-y-6 pt-4 border-t border-slate-100 dark:border-slate-800 animate-in fade-in duration-300">
                {/* Active Session Info Banner */}
                <div className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 gap-4 text-sm text-blue-700 dark:text-blue-400">
                  <div className="space-y-1">
                    <div className="font-semibold flex items-center gap-1.5 text-base">
                      <ListTodo className="w-4.5 h-4.5 text-blue-500 animate-pulse" />
                      Active Audit Session
                    </div>
                    <div>Started: <span className="font-bold">{new Date(activeSession.createdAt).toLocaleString()}</span> by <span className="font-bold">{activeSession.createdBy.name}</span></div>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200"
                      onClick={handleSaveProgress}
                      disabled={savingProgress}
                    >
                      <Save className="w-4 h-4 mr-1.5" />
                      {savingProgress ? "Saving..." : "Save Progress"}
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="bg-white border-red-200 text-red-600 hover:bg-red-50 dark:bg-slate-900 dark:border-slate-800 dark:text-red-400"
                      onClick={handleAbandonSession}
                    >
                      <Trash2 className="w-4 h-4 mr-1.5" />
                      Abandon
                    </Button>
                    <Button 
                      size="sm" 
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={handleCompleteSession}
                      disabled={submittingCount}
                    >
                      <CheckCircle className="w-4 h-4 mr-1.5" />
                      {submittingCount ? "Submitting..." : "Complete Audit"}
                    </Button>
                  </div>
                </div>

                {/* Audit Sheet Filter */}
                <div className="flex items-center justify-between gap-4">
                  <Label className="text-base font-bold text-slate-800 dark:text-slate-200">Stock Count Sheet</Label>
                  <div className="relative w-full max-w-xs group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 group-hover:text-blue-500 transition-colors" />
                    <Input 
                      placeholder="Filter counting items..." 
                      className="pl-9 h-8.5 text-xs bg-white dark:bg-slate-950 border-slate-200/60 dark:border-slate-800/60"
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                    />
                  </div>
                </div>

                {/* Audit Items Table */}
                <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50 dark:bg-slate-900 hover:bg-transparent">
                        <TableHead>SKU</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Expected Stock</TableHead>
                        <TableHead className="text-center w-36">Actual Physical Count</TableHead>
                        <TableHead className="text-center w-28">Live Variance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeFilteredItems.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center h-20 text-slate-500">
                            No products found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        activeFilteredItems.map((item: any) => {
                          const expected = item.expectedQuantity;
                          const actual = counts[item.productId] ?? expected;
                          const variance = actual - expected;

                          return (
                            <TableRow key={item.id} className="border-slate-200/60 dark:border-slate-800/60">
                              <TableCell className="font-mono text-xs text-slate-500 font-semibold">{item.product.sku}</TableCell>
                              <TableCell className="font-bold text-slate-800 dark:text-slate-200">{item.product.name}</TableCell>
                              <TableCell className="text-right font-medium text-slate-600 dark:text-slate-400">{expected}</TableCell>
                              <TableCell className="text-center">
                                <Input 
                                  type="number" 
                                  min="0"
                                  className="h-8.5 w-24 mx-auto text-center font-bold text-sm bg-white dark:bg-slate-950 border-slate-200"
                                  value={actual}
                                  onChange={(e) => handleQtyChange(item.productId, parseInt(e.target.value, 10) || 0)}
                                />
                              </TableCell>
                              <TableCell className="text-center">
                                {variance === 0 ? (
                                  <span className="text-slate-400 font-medium text-xs">0</span>
                                ) : (
                                  <span className={`font-extrabold text-sm ${variance > 0 ? "text-blue-500" : "text-red-500"}`}>
                                    {variance > 0 ? `+${variance}` : variance}
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div className="text-center py-16 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 space-y-3">
                <ListTodo className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
                <div className="font-semibold text-slate-600 dark:text-slate-300">No active stock audit session</div>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">Select an inventory location above and click "Start Audit Session" to begin auditing stock counts.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4 animate-in fade-in duration-300">
          {/* Audit History Log List */}
          {sessions.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
              No audit sessions found in the history logs.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                    <TableHead>Audit Date</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Auditor</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Total Items Audited</TableHead>
                    <TableHead className="text-center">Variances Identified</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((sess) => {
                    const totalItems = sess.items.length;
                    const itemsWithVariance = sess.items.filter((i: any) => i.variance !== 0).length;
                    
                    return (
                      <TableRow key={sess.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-800/60">
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-slate-800 dark:text-white font-semibold">
                              {new Date(sess.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block font-mono mt-0.5">
                            {new Date(sess.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-800 dark:text-slate-200">
                          {sess.location.name}
                        </TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-300">
                          {sess.createdBy.name}
                        </TableCell>
                        <TableCell className="text-center">
                          {getSessionStatusBadge(sess.status)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-slate-900 dark:text-white">
                          {totalItems} products
                        </TableCell>
                        <TableCell className="text-center">
                          {sess.status === "COMPLETED" ? (
                            itemsWithVariance > 0 ? (
                              <Badge className="bg-red-500 text-white font-bold gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                {itemsWithVariance} item(s) mismatched
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-500 text-white font-bold gap-1">
                                <Check className="w-3 h-3" />
                                Fully Mapped
                              </Badge>
                            )
                          ) : (
                            <span className="text-slate-400 text-xs">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
