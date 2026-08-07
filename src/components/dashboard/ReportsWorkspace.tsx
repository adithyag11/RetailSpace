"use client";

import { useState } from "react";
import { 
  Download, 
  Printer, 
  Mail, 
  Clock, 
  Trash2, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle,
  FileText,
  Send,
  Calendar
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  getFinancialReportData, 
  getInventoryReportData, 
  getSalesReportData,
  createScheduledReport,
  deleteScheduledReport,
  triggerImmediateSendReport
} from "@/actions/reporting";

interface ReportsWorkspaceProps {
  initialSubscriptions: any[];
}

export function ReportsWorkspace({ initialSubscriptions }: ReportsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"generate" | "schedule">("generate");
  const [reportType, setReportType] = useState<"FINANCIAL" | "INVENTORY" | "SALES">("FINANCIAL");
  
  // Date states (Default: last 30 days)
  const defaultStartDate = new Date();
  defaultStartDate.setDate(defaultStartDate.getDate() - 30);
  const [startDate, setStartDate] = useState(defaultStartDate.toISOString().split("T")[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);

  // Preview data state
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<any>(null);
  
  // Scheduled reports states
  const [subscriptions, setSubscriptions] = useState<any[]>(initialSubscriptions);
  const [schedType, setSchedType] = useState("FINANCIAL");
  const [schedFreq, setSchedFreq] = useState("WEEKLY");
  const [schedEmail, setSchedEmail] = useState("");
  const [schedLoading, setSchedLoading] = useState(false);

  // General messages
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleGenerateReport = async () => {
    setError("");
    setLoading(true);
    setReportData(null);

    try {
      let res;
      if (reportType === "FINANCIAL") {
        res = await getFinancialReportData(startDate, endDate);
      } else if (reportType === "INVENTORY") {
        res = await getInventoryReportData();
      } else {
        res = await getSalesReportData(startDate, endDate);
      }

      if (res.success && res.data) {
        setReportData(res.data);
      } else {
        setError(res.error || "Failed to compile report data");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    if (!reportData) return;

    let csvContent = "";
    let fileName = `${reportType.toLowerCase()}_report.csv`;

    if (reportType === "FINANCIAL") {
      const d = reportData;
      csvContent += "Financial Performance Report\n";
      csvContent += `Period,${d.startDate} to ${d.endDate}\n\n`;
      csvContent += "Metric,Value\n";
      csvContent += `Gross Sales Revenue,$${d.grossRevenue}\n`;
      csvContent += `Cost of Goods Sold (COGS),$${d.cogs}\n`;
      csvContent += `Gross Operating Margin,$${d.grossProfit}\n`;
      csvContent += `Total Operating Expenses,$${d.operatingExpenses}\n`;
      csvContent += `Net Operating Profit,$${d.netProfit}\n`;
      csvContent += `Gross Margin,${d.grossMarginPercent}%\n`;
      csvContent += `Net Margin,${d.netMarginPercent}%\n`;
      csvContent += `Total Sales Invoices,${d.transactionCount}\n`;
    } else if (reportType === "INVENTORY") {
      const d = reportData;
      csvContent += "Inventory Status Report\n";
      csvContent += `Generated On,${new Date().toLocaleDateString()}\n\n`;
      csvContent += "Inventory Summary\n";
      csvContent += `Total SKUs,${d.totalProducts}\n`;
      csvContent += `Total Stock Quantity,${d.totalItemsStock}\n`;
      csvContent += `Stock Valuation (Cost),$${d.totalValuationCost}\n`;
      csvContent += `Stock Valuation (Retail),$${d.totalValuationRetail}\n`;
      csvContent += `Low Stock SKUs Count,${d.lowStockCount}\n\n`;

      csvContent += "Category Distribution\n";
      csvContent += "Category Name,Units in Stock,Retail Value\n";
      d.categoryDistribution.forEach((cat: any) => {
        csvContent += `"${cat.name}",${cat.quantity},$${cat.value}\n`;
      });
      csvContent += "\n";

      csvContent += "Low Stock Items Alert\n";
      csvContent += "SKU,Product Name,Category,Reorder Threshold,Current Stock\n";
      d.lowStockItems.forEach((item: any) => {
        csvContent += `"${item.sku}","${item.name}","${item.category}",${item.threshold},${item.quantity}\n`;
      });
    } else {
      const d = reportData;
      csvContent += "Sales and Checkout Logs Report\n";
      csvContent += `Period,${d.startDate} to ${d.endDate}\n\n`;
      csvContent += "Sales Summary\n";
      csvContent += `Gross Revenue,$${d.totalRevenue}\n`;
      csvContent += `Transactions count,${d.totalOrders}\n`;
      csvContent += `Total Items Sold,${d.totalItemsSold}\n`;
      csvContent += `Average Order Value,$${d.averageOrderValue}\n\n`;

      csvContent += "Top Selling Items\n";
      csvContent += "Product Name,Quantity Sold,Estimated Revenue\n";
      d.topSellers.forEach((item: any) => {
        csvContent += `"${item.name}",${item.quantity},$${item.revenue}\n`;
      });
      csvContent += "\n";

      csvContent += "Checkout Transactions Log\n";
      csvContent += "Invoice ID,Timestamp,Customer,Total Amount,Items count\n";
      d.salesLog.forEach((s: any) => {
        csvContent += `"${s.id.slice(0, 8)}","${new Date(s.date).toLocaleString()}","${s.customer}",$${s.total},${s.itemCount}\n`;
      });
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedEmail) return;

    setError("");
    setSuccess("");
    setSchedLoading(true);

    try {
      const res = await createScheduledReport({
        reportType: schedType,
        frequency: schedFreq,
        email: schedEmail,
      });

      if (res.success && res.subscription) {
        setSuccess("Report subscription created successfully.");
        setSchedEmail("");
        setSubscriptions((prev) => [res.subscription, ...prev]);
      } else {
        setError(res.error || "Failed to create subscription");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setSchedLoading(false);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this scheduled report subscription?")) {
      return;
    }
    setError("");
    setSuccess("");

    try {
      const res = await deleteScheduledReport(id);
      if (res.success) {
        setSuccess("Subscription cancelled successfully.");
        setSubscriptions((prev) => prev.filter((s) => s.id !== id));
      } else {
        setError(res.error || "Failed to delete subscription");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    }
  };

  const handleTriggerTestEmail = async (id: string) => {
    setError("");
    setSuccess("");

    try {
      const res = await triggerImmediateSendReport(id);
      if (res.success) {
        setSuccess(res.message || "Test email sent successfully.");
      } else {
        setError(res.error || "Failed to send test email");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    }
  };

  return (
    <div className="space-y-6">
      {/* Tab bar header */}
      <div className="flex justify-between items-center no-print">
        <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl max-w-fit border border-slate-200/40 dark:border-slate-800/40 shadow-inner">
          <button
            onClick={() => setActiveTab("generate")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "generate"
                ? "bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200/40 dark:border-slate-800/40"
                : "text-slate-600 dark:text-slate-450 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Report Workspace
          </button>
          <button
            onClick={() => setActiveTab("schedule")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "schedule"
                ? "bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200/40 dark:border-slate-800/40"
                : "text-slate-600 dark:text-slate-450 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Automated Schedules
          </button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 flex items-start gap-3 animate-in fade-in no-print">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 flex items-start gap-3 animate-in fade-in no-print">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{success}</span>
        </div>
      )}

      {activeTab === "generate" ? (
        <div className="space-y-6">
          {/* Generation form panel */}
          <Card className="border border-slate-200/60 dark:border-slate-800/60 shadow-sm no-print">
            <CardHeader>
              <CardTitle className="text-slate-900 dark:text-white">Generate Operations Report</CardTitle>
              <CardDescription>Select report type, choose target date window, and load details.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="space-y-2">
                  <Label htmlFor="report-type">Report Type</Label>
                  <Select value={reportType} onValueChange={(val: any) => setReportType(val)}>
                    <SelectTrigger id="report-type">
                      <SelectValue placeholder="Financial Performance" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FINANCIAL">Financial Performance</SelectItem>
                      <SelectItem value="INVENTORY">Inventory Valuation & Status</SelectItem>
                      <SelectItem value="SALES">Sales & POS Checkout Log</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="start-date">Start Date</Label>
                  <Input
                    id="start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    disabled={reportType === "INVENTORY"}
                    className="w-full"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="end-date">End Date</Label>
                  <Input
                    id="end-date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    disabled={reportType === "INVENTORY"}
                    className="w-full"
                  />
                </div>

                <Button 
                  onClick={handleGenerateReport} 
                  disabled={loading}
                  className="bg-blue-600 hover:bg-blue-700 text-white w-full h-10 shadow-lg shadow-blue-600/10"
                >
                  {loading ? "Compiling..." : "Generate Details"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Preview View Area */}
          {reportData && (
            <div className="space-y-6 animate-in fade-in duration-300">
              {/* Document actions controls */}
              <div className="flex justify-end gap-2 no-print">
                <Button variant="outline" onClick={exportCSV} className="gap-2 bg-white/50 dark:bg-slate-900/50">
                  <Download className="w-4 h-4" />
                  Export CSV
                </Button>
                <Button variant="outline" onClick={handlePrint} className="gap-2 bg-white/50 dark:bg-slate-900/50">
                  <Printer className="w-4 h-4" />
                  Print / Save PDF
                </Button>
              </div>

              {/* Printable container */}
              <div className="print-content space-y-6 bg-white dark:bg-slate-950 p-6 md:p-8 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 shadow-lg print:border-none print:shadow-none print:p-0">
                
                {/* Print only header */}
                <div className="hidden print:flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Workhorse Operational Report</h1>
                    <p className="text-xs text-slate-500 mt-1">Generated dynamically on {new Date().toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 bg-slate-100 text-slate-800 rounded">
                      {reportType}
                    </span>
                  </div>
                </div>

                {/* Sub-report content */}
                {reportType === "FINANCIAL" && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Financial Profitability Report Summary</h3>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        Performance period: <span className="font-semibold">{reportData.startDate}</span> to <span className="font-semibold">{reportData.endDate}</span>.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Gross Sales Revenue</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">${reportData.grossRevenue}</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Cost of Goods (COGS)</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">${reportData.cogs}</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Gross Operating Margin</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">${reportData.grossProfit}</span>
                        <span className="text-[10px] text-blue-600 dark:text-blue-450 font-medium mt-1 block">Margin: {reportData.grossMarginPercent}%</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Net Operating Profit</span>
                        <span className={`text-2xl font-bold mt-1.5 block ${reportData.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                          ${reportData.netProfit}
                        </span>
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-450 font-medium mt-1 block">Margin: {reportData.netMarginPercent}%</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white dark:bg-slate-900">
                      <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 mb-3">Operating Summary</h4>
                      <ul className="space-y-2 text-sm">
                        <li className="flex justify-between border-b border-slate-100 dark:border-slate-850 pb-1.5 text-slate-650 dark:text-slate-350">
                          <span>Total Recorded Invoices:</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{reportData.transactionCount}</span>
                        </li>
                        <li className="flex justify-between border-b border-slate-100 dark:border-slate-850 pb-1.5 text-slate-650 dark:text-slate-350">
                          <span>Total Operating Expenses Logged:</span>
                          <span className="font-semibold text-slate-900 dark:text-white">${reportData.operatingExpenses}</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                )}

                {reportType === "INVENTORY" && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Inventory Valuation & Status Summary</h3>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Asset health overview across storefronts and warehouses.</p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Active SKUs</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">{reportData.totalProducts}</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Physical Stocks</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">{reportData.totalItemsStock} units</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Retail Valuation</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">${reportData.totalValuationRetail}</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Low Stock Alerts</span>
                        <span className={`text-2xl font-bold mt-1.5 block ${reportData.lowStockCount > 0 ? "text-amber-600" : "text-slate-900 dark:text-white"}`}>
                          {reportData.lowStockCount} items
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Category distribution summary */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200">Category Distribution</h4>
                        <div className="border border-slate-200/60 dark:border-slate-800/60 rounded-xl overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-slate-50/50 dark:bg-slate-950/20 hover:bg-transparent">
                                <TableHead className="text-xs">Category</TableHead>
                                <TableHead className="text-xs">Stock Units</TableHead>
                                <TableHead className="text-xs text-right">Retail Value</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {reportData.categoryDistribution.map((cat: any) => (
                                <TableRow key={cat.name} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50">
                                  <TableCell className="font-medium text-xs">{cat.name}</TableCell>
                                  <TableCell className="text-xs">{cat.quantity}</TableCell>
                                  <TableCell className="text-xs text-right font-semibold">${cat.value}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>

                      {/* Low stock item checklist */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200">Low Stock Item Details</h4>
                        <div className="border border-slate-200/60 dark:border-slate-800/60 rounded-xl overflow-hidden max-h-[300px] overflow-y-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-slate-50/50 dark:bg-slate-950/20 hover:bg-transparent sticky top-0">
                                <TableHead className="text-xs">Product</TableHead>
                                <TableHead className="text-xs">SKU</TableHead>
                                <TableHead className="text-xs text-right">Qty / Limit</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {reportData.lowStockItems.map((item: any) => (
                                <TableRow key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50">
                                  <TableCell className="font-medium text-xs truncate max-w-[150px]">{item.name}</TableCell>
                                  <TableCell className="text-xs font-mono">{item.sku}</TableCell>
                                  <TableCell className="text-xs text-right text-amber-600 font-semibold">{item.quantity} / {item.threshold}</TableCell>
                                </TableRow>
                              ))}
                              {reportData.lowStockItems.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={3} className="text-center text-xs py-10 text-slate-400">
                                    All items are adequately stocked.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {reportType === "SALES" && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Sales & Checkout Performance summary</h3>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        Performance period: <span className="font-semibold">{reportData.startDate}</span> to <span className="font-semibold">{reportData.endDate}</span>.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Gross Sales Revenue</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">${reportData.totalRevenue}</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Transaction Count</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">{reportData.totalOrders} checkouts</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Units Sold</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">{reportData.totalItemsSold} items</span>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Avg Ticket Size</span>
                        <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 block">${reportData.averageOrderValue}</span>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200">Top Selling Products</h4>
                      <div className="border border-slate-200/60 dark:border-slate-800/60 rounded-xl overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50/50 dark:bg-slate-950/20 hover:bg-transparent">
                              <TableHead className="text-xs">Product Name</TableHead>
                              <TableHead className="text-xs text-center">Quantity Sold</TableHead>
                              <TableHead className="text-xs text-right">Revenue Generated</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {reportData.topSellers.map((item: any) => (
                              <TableRow key={item.name} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50">
                                <TableCell className="font-medium text-xs">{item.name}</TableCell>
                                <TableCell className="text-xs text-center">{item.quantity}</TableCell>
                                <TableCell className="text-xs text-right font-semibold">${item.revenue}</TableCell>
                              </TableRow>
                            ))}
                            {reportData.topSellers.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={3} className="text-center py-6 text-xs text-slate-400">
                                  No product sales logged in this period.
                                  </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {!reportData && !loading && (
            <div className="flex flex-col items-center justify-center p-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-white/40 dark:bg-slate-950/40 text-center">
              <FileText className="w-12 h-12 text-slate-450 mb-3" />
              <h3 className="font-bold text-slate-850 dark:text-slate-100 text-sm">No Report Generated</h3>
              <p className="text-xs text-slate-450 mt-1 max-w-xs">Select options and click "Generate Details" to compile operational results.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in duration-300">
          
          {/* Scheduling Setup form card */}
          <div className="lg:col-span-1">
            <Card className="border border-slate-200/60 dark:border-slate-800/60 shadow-sm">
              <CardHeader>
                <CardTitle className="text-slate-900 dark:text-white">Schedule Report Dispatch</CardTitle>
                <CardDescription>Setup automatic report delivery directly to email targets.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateSchedule} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="sched-type">Report Content</Label>
                    <Select value={schedType} onValueChange={(val: any) => setSchedType(val)}>
                      <SelectTrigger id="sched-type">
                        <SelectValue placeholder="Financial Performance" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FINANCIAL">Financial Performance</SelectItem>
                        <SelectItem value="INVENTORY">Inventory Valuation & Status</SelectItem>
                        <SelectItem value="SALES">Sales & POS Checkout Log</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sched-freq">Delivery Frequency</Label>
                    <Select value={schedFreq} onValueChange={(val: any) => setSchedFreq(val)}>
                      <SelectTrigger id="sched-freq">
                        <SelectValue placeholder="Weekly" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DAILY">Daily Delivery</SelectItem>
                        <SelectItem value="WEEKLY">Weekly Delivery</SelectItem>
                        <SelectItem value="MONTHLY">Monthly Delivery</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sched-email">Recipient Email Address</Label>
                    <Input
                      id="sched-email"
                      type="email"
                      placeholder="manager@example.com"
                      value={schedEmail}
                      onChange={(e) => setSchedEmail(e.target.value)}
                      required
                    />
                  </div>

                  <Button 
                    type="submit" 
                    disabled={schedLoading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/10"
                  >
                    {schedLoading ? "Subscribing..." : "Schedule Report"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Active Schedules listing tab */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Active Delivery Subscriptions</h3>
            <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                    <TableHead className="text-xs">Report Type</TableHead>
                    <TableHead className="text-xs">Frequency</TableHead>
                    <TableHead className="text-xs">Recipient Email</TableHead>
                    <TableHead className="text-xs text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subscriptions.map((sub) => (
                    <TableRow key={sub.id} className="transition-colors border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <TableCell className="font-semibold text-xs text-slate-850 dark:text-white uppercase tracking-wider">{sub.reportType}</TableCell>
                      <TableCell className="text-xs">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/10">
                          {sub.frequency}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs font-mono">{sub.email}</TableCell>
                      <TableCell className="text-right flex items-center justify-end gap-1.5 h-12">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleTriggerTestEmail(sub.id)}
                          className="hover:bg-blue-50 dark:hover:bg-blue-950/20 hover:text-blue-600 transition-colors"
                          title="Force dispatch test report email now"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteSchedule(sub.id)}
                          className="hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 transition-colors"
                          title="Delete subscription schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-550" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {subscriptions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
                        No automated email dispatches scheduled.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
