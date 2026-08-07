"use client";

import { useState, useTransition } from "react";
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
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { 
  Search, 
  Plus, 
  Users, 
  Award, 
  Coins, 
  Calendar, 
  History, 
  FileText, 
  Tag, 
  UserPlus, 
  Mail, 
  Phone,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Ticket
} from "lucide-react";
import { createCustomer, getCustomerDetails, logCustomerVisit } from "@/actions/customer";
import { createCoupon } from "@/actions/coupon";

interface CustomerWorkspaceProps {
  initialCustomers: any[];
  initialCoupons: any[];
}

export function CustomerWorkspace({ initialCustomers, initialCoupons }: CustomerWorkspaceProps) {
  // Navigation State
  const [activeSubTab, setActiveSubTab] = useState<"directory" | "coupons">("directory");
  
  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  
  // Dialog Open States
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [isCouponOpen, setIsCouponOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  
  // Selected Customer Details State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [detailedCustomer, setDetailedCustomer] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailTab, setDetailTab] = useState<"sales" | "loyalty" | "visits">("sales");

  // Create Customer Form State
  const [custName, setCustName] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [creatingCust, setCreatingCust] = useState(false);

  // Create Coupon Form State
  const [couponCode, setCouponCode] = useState("");
  const [couponType, setCouponType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [couponValue, setCouponValue] = useState("");
  const [couponMinSpend, setCouponMinSpend] = useState("");
  const [couponCost, setCouponCost] = useState("");
  const [creatingCoupon, setCreatingCoupon] = useState(false);

  // Log Visit Form State
  const [visitNotes, setVisitNotes] = useState("");
  const [loggingVisit, setLoggingVisit] = useState(false);

  const [isPending, startTransition] = useTransition();

  const handleOpenDetails = async (id: string) => {
    setSelectedCustomerId(id);
    setDetailedCustomer(null);
    setIsDetailOpen(true);
    setLoadingDetails(true);
    setDetailTab("sales");

    const res = await getCustomerDetails(id);
    if (res.success && res.customer) {
      setDetailedCustomer(res.customer);
    } else {
      alert("Failed to load customer details");
      setIsDetailOpen(false);
    }
    setLoadingDetails(false);
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName) return;

    setCreatingCust(true);
    const res = await createCustomer({
      name: custName,
      email: custEmail.trim() || undefined,
      phone: custPhone.trim() || undefined,
    });

    if (res.success) {
      setIsCustomerOpen(false);
      setCustName("");
      setCustEmail("");
      setCustPhone("");
      // Refresh parent page
      startTransition(() => {
        window.location.reload();
      });
    } else {
      alert(res.error || "Failed to create customer");
    }
    setCreatingCust(false);
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode || !couponValue) return;

    setCreatingCoupon(true);
    const res = await createCoupon({
      code: couponCode,
      discountType: couponType,
      discountValue: parseFloat(couponValue),
      minOrderValue: couponMinSpend ? parseFloat(couponMinSpend) : undefined,
      pointsCost: couponCost ? parseInt(couponCost, 10) : undefined,
    });

    if (res.success) {
      setIsCouponOpen(false);
      setCouponCode("");
      setCouponValue("");
      setCouponMinSpend("");
      setCouponCost("");
      startTransition(() => {
        window.location.reload();
      });
    } else {
      alert(res.error || "Failed to create coupon");
    }
    setCreatingCoupon(false);
  };

  const handleLogVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !visitNotes.trim()) return;

    setLoggingVisit(true);
    const res = await logCustomerVisit(selectedCustomerId, visitNotes);
    if (res.success) {
      setVisitNotes("");
      // Reload details
      const detailsRes = await getCustomerDetails(selectedCustomerId);
      if (detailsRes.success && detailsRes.customer) {
        setDetailedCustomer(detailsRes.customer);
      }
    } else {
      alert(res.error || "Failed to log visit notes");
    }
    setLoggingVisit(false);
  };

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case "BRONZE":
        return <Badge className="bg-amber-600/80 text-white border-none">Bronze</Badge>;
      case "SILVER":
        return <Badge className="bg-slate-400 text-white border-none">Silver</Badge>;
      case "GOLD":
        return <Badge className="bg-yellow-500 text-white border-none flex gap-1 items-center"><Sparkles className="w-3 h-3" /> Gold</Badge>;
      case "PLATINUM":
        return <Badge className="bg-blue-600 text-white border-none flex gap-1 items-center"><Award className="w-3 h-3" /> Platinum</Badge>;
      default:
        return <Badge variant="outline">{tier}</Badge>;
    }
  };

  const filteredCustomers = initialCustomers.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (c.phone && c.phone.includes(searchQuery))
  );

  // Stats
  const totalCustomers = initialCustomers.length;
  const highTierCount = initialCustomers.filter(c => c.tier === "GOLD" || c.tier === "PLATINUM").length;
  const totalActivePoints = initialCustomers.reduce((sum, c) => sum + c.points, 0);

  return (
    <div className="space-y-6">
      {/* Overview Stats Row */}
      <div className="grid gap-6 grid-cols-1 md:grid-cols-3">
        <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md flex items-center justify-between transition-transform hover:-translate-y-1">
          <div>
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total CRM Profiles</h4>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{totalCustomers}</p>
            <span className="text-[10px] text-slate-450 mt-1 block">Active customer database size</span>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md flex items-center justify-between transition-transform hover:-translate-y-1">
          <div>
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Premium Members</h4>
            <p className="text-3xl font-extrabold text-amber-500 mt-2">{highTierCount}</p>
            <span className="text-[10px] text-slate-450 mt-1 block">Gold and Platinum tier segments</span>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-950/20 text-amber-500 rounded-xl">
            <Sparkles className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md flex items-center justify-between transition-transform hover:-translate-y-1">
          <div>
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Outstanding Points</h4>
            <p className="text-3xl font-extrabold text-emerald-500 mt-2">{totalActivePoints}</p>
            <span className="text-[10px] text-slate-450 mt-1 block">Total points available for checkout discount</span>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500 rounded-xl">
            <Coins className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Sub Tabs Toggle and Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/40 dark:border-slate-800/40">
          <Button 
            variant={activeSubTab === "directory" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveSubTab("directory")}
            className="rounded-lg text-xs"
          >
            <Users className="w-3.5 h-3.5 mr-1.5" />
            Customer Directory
          </Button>
          <Button 
            variant={activeSubTab === "coupons" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveSubTab("coupons")}
            className="rounded-lg text-xs"
          >
            <Ticket className="w-3.5 h-3.5 mr-1.5" />
            Reward Coupons
          </Button>
        </div>

        <div className="flex gap-2">
          {activeSubTab === "directory" ? (
            <Dialog open={isCustomerOpen} onOpenChange={setIsCustomerOpen}>
              <DialogTrigger render={
                <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-sm text-xs h-9">
                  <UserPlus className="w-4 h-4" />
                  Add Customer Profile
                </Button>
              } />
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Register Customer</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateCustomer} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="custName">Full Name</Label>
                    <Input 
                      id="custName" 
                      placeholder="e.g. Alice Vance" 
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      required 
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="custEmail">Email Address (Optional)</Label>
                    <Input 
                      id="custEmail" 
                      type="email" 
                      placeholder="alice@vance.com"
                      value={custEmail}
                      onChange={(e) => setCustEmail(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="custPhone">Phone Number (Optional)</Label>
                    <Input 
                      id="custPhone" 
                      placeholder="555-0101"
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                    />
                  </div>

                  <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                    <Button type="button" variant="outline" onClick={() => setIsCustomerOpen(false)}>Cancel</Button>
                    <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white" disabled={creatingCust}>
                      {creatingCust ? "Saving..." : "Create Profile"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          ) : (
            <Dialog open={isCouponOpen} onOpenChange={setIsCouponOpen}>
              <DialogTrigger render={
                <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-sm text-xs h-9">
                  <Plus className="w-4 h-4" />
                  Create Reward Coupon
                </Button>
              } />
              <DialogContent className="sm:max-w-[450px]">
                <DialogHeader>
                  <DialogTitle>Generate Reward Coupon</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateCoupon} className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="couponCode">Coupon Code</Label>
                      <Input 
                        id="couponCode" 
                        placeholder="e.g. WELCOME10" 
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        required 
                        className="font-mono uppercase"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Discount Type</Label>
                      <Select 
                        value={couponType} 
                        onValueChange={(val: any) => setCouponType(val)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                          <SelectItem value="FIXED_AMOUNT">Fixed Amount ($)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="couponValue">Value</Label>
                      <Input 
                        id="couponValue" 
                        type="number" 
                        step="0.01" 
                        placeholder="10" 
                        value={couponValue}
                        onChange={(e) => setCouponValue(e.target.value)}
                        required 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="couponMinSpend">Min Spend ($)</Label>
                      <Input 
                        id="couponMinSpend" 
                        type="number" 
                        placeholder="20" 
                        value={couponMinSpend}
                        onChange={(e) => setCouponMinSpend(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="couponCost">Loyalty Cost (Points)</Label>
                      <Input 
                        id="couponCost" 
                        type="number" 
                        placeholder="500" 
                        value={couponCost}
                        onChange={(e) => setCouponCost(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                    <Button type="button" variant="outline" onClick={() => setIsCouponOpen(false)}>Cancel</Button>
                    <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white" disabled={creatingCoupon}>
                      {creatingCoupon ? "Saving..." : "Generate Coupon"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Workspace Contents */}
      {activeSubTab === "directory" ? (
        <div className="space-y-4">
          {/* Customer Directory Tab */}
          <div className="relative w-full max-w-sm group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 group-hover:text-blue-500 transition-colors" />
            <Input 
              placeholder="Search customers by name, email or phone..." 
              className="pl-9 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 focus-visible:ring-blue-500 shadow-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                  <TableHead>Customer</TableHead>
                  <TableHead>Contact Information</TableHead>
                  <TableHead className="text-center">Loyalty Tier</TableHead>
                  <TableHead className="text-right">Loyalty Points</TableHead>
                  <TableHead className="text-right">Lifetime Spend</TableHead>
                  <TableHead>Last Visit</TableHead>
                  <TableHead className="text-right">Profile</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center h-24 text-slate-550">
                      No customer profiles matched the search criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCustomers.map((cust) => (
                    <TableRow 
                      key={cust.id} 
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-800/60 cursor-pointer"
                      onClick={() => handleOpenDetails(cust.id)}
                    >
                      <TableCell className="font-bold text-slate-900 dark:text-white">
                        {cust.name}
                      </TableCell>
                      <TableCell className="text-xs space-y-0.5">
                        {cust.email && <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-350"><Mail className="w-3.5 h-3.5 text-slate-400" /> {cust.email}</div>}
                        {cust.phone && <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-350"><Phone className="w-3.5 h-3.5 text-slate-400" /> {cust.phone}</div>}
                        {!cust.email && !cust.phone && <span className="text-slate-400">No contact info</span>}
                      </TableCell>
                      <TableCell className="text-center">
                        {getTierBadge(cust.tier)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-slate-800 dark:text-slate-200">
                        {cust.points} pt
                      </TableCell>
                      <TableCell className="text-right font-extrabold text-slate-900 dark:text-white">
                        ${cust.lifetimeValue.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-slate-550 text-xs">
                        {cust.lastVisitDate ? new Date(cust.lastVisitDate).toLocaleDateString() : "Never recorded"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="h-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/20 text-xs font-semibold"
                          onClick={(e) => { e.stopPropagation(); handleOpenDetails(cust.id); }}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Coupons Tab */}
          <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                  <TableHead>Coupon Code</TableHead>
                  <TableHead>Discount Type</TableHead>
                  <TableHead className="text-right">Discount Value</TableHead>
                  <TableHead className="text-right">Min Order Spend</TableHead>
                  <TableHead className="text-right">Loyalty Cost</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialCoupons.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center h-24 text-slate-500">
                      No active reward coupons configured.
                    </TableCell>
                  </TableRow>
                ) : (
                  initialCoupons.map((coupon) => (
                    <TableRow key={coupon.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-800/60">
                      <TableCell className="font-mono font-bold text-slate-800 dark:text-white uppercase tracking-wider text-xs">
                        {coupon.code}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-600 dark:text-slate-350">
                        {coupon.discountType === "PERCENTAGE" ? "Percentage Off" : "Fixed Amount Discount"}
                      </TableCell>
                      <TableCell className="text-right font-extrabold text-slate-800 dark:text-slate-200">
                        {coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}%` : `$${coupon.discountValue.toFixed(2)}`}
                      </TableCell>
                      <TableCell className="text-right font-medium text-slate-600 dark:text-slate-400">
                        ${coupon.minOrderValue.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-blue-600 dark:text-blue-400">
                        {coupon.pointsCost > 0 ? `${coupon.pointsCost} pts` : "Free"}
                      </TableCell>
                      <TableCell className="text-center">
                        {coupon.isActive ? (
                          <Badge className="bg-emerald-500 text-white">Active</Badge>
                        ) : (
                          <Badge variant="destructive">Inactive</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Customer Detail Drawer/Modal */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
          {loadingDetails ? (
            <div className="text-center py-16 text-slate-500 animate-pulse">Loading profile history...</div>
          ) : detailedCustomer && (
            <>
              <DialogHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2">
                  <div>
                    <DialogTitle className="text-xl font-bold flex items-center gap-2">
                      {detailedCustomer.name}
                    </DialogTitle>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-slate-500">
                      {detailedCustomer.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-400" /> {detailedCustomer.email}</span>}
                      {detailedCustomer.phone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" /> {detailedCustomer.phone}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getTierBadge(detailedCustomer.loyaltyAccount.tier)}
                    <Badge className="bg-slate-100 dark:bg-slate-900 border-slate-200 text-slate-700 dark:text-slate-300 font-bold">{detailedCustomer.loyaltyAccount.points} pt</Badge>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-6 mt-4">
                {/* Drawer Tab Switcher */}
                <div className="flex border-b border-slate-100 dark:border-slate-800 text-xs">
                  <button 
                    type="button"
                    onClick={() => setDetailTab("sales")}
                    className={`pb-2.5 px-4 font-semibold border-b-2 transition-all ${detailTab === "sales" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-900"}`}
                  >
                    <FileText className="w-3.5 h-3.5 inline mr-1" />
                    Receipts ({detailedCustomer.sales.length})
                  </button>
                  <button 
                    type="button"
                    onClick={() => setDetailTab("loyalty")}
                    className={`pb-2.5 px-4 font-semibold border-b-2 transition-all ${detailTab === "loyalty" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-900"}`}
                  >
                    <Coins className="w-3.5 h-3.5 inline mr-1" />
                    Points Ledger ({detailedCustomer.loyaltyAccount.transactions.length})
                  </button>
                  <button 
                    type="button"
                    onClick={() => setDetailTab("visits")}
                    className={`pb-2.5 px-4 font-semibold border-b-2 transition-all ${detailTab === "visits" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-900"}`}
                  >
                    <Calendar className="w-3.5 h-3.5 inline mr-1" />
                    Visits & Notes ({detailedCustomer.visits.length})
                  </button>
                </div>

                {/* Sales Receipts Tab */}
                {detailTab === "sales" && (
                  <div className="space-y-3">
                    {detailedCustomer.sales.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 text-xs">No transaction history recorded yet.</div>
                    ) : (
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {detailedCustomer.sales.map((sale: any) => (
                          <div key={sale.id} className="bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/50 p-3.5 rounded-xl space-y-2 text-xs">
                            <div className="flex justify-between items-center font-semibold text-slate-800 dark:text-slate-200">
                              <span className="font-mono">SALE-{sale.id.slice(0, 8).toUpperCase()}</span>
                              <span className="font-extrabold text-blue-600">${sale.totalAmount.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-slate-400 text-[10px]">
                              <span>Date: {new Date(sale.createdAt).toLocaleString()}</span>
                              {sale.couponCode && <Badge variant="outline" className="bg-white text-[9px] uppercase px-1">Coupon: {sale.couponCode}</Badge>}
                            </div>
                            <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-wrap gap-x-3 gap-y-1 text-slate-650 dark:text-slate-350">
                              {sale.items.map((item: any) => (
                                <span key={item.id} className="whitespace-nowrap font-medium">
                                  {item.product.name} (x{item.quantity})
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Loyalty Point Ledger Tab */}
                {detailTab === "loyalty" && (
                  <div className="space-y-3">
                    {detailedCustomer.loyaltyAccount.transactions.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 text-xs">No point transactions found.</div>
                    ) : (
                      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                        {detailedCustomer.loyaltyAccount.transactions.map((tx: any) => (
                          <div key={tx.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200/40 dark:border-slate-850 text-xs gap-4">
                            <div className="space-y-1 flex-1">
                              <p className="font-bold text-slate-750 dark:text-slate-200 leading-snug">{tx.description || "Points Adjusted"}</p>
                              <span className="text-[10px] text-slate-400 font-mono block">{new Date(tx.createdAt).toLocaleString()}</span>
                            </div>
                            <div className="text-right">
                              <span className={`font-black text-sm ${tx.points >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                                {tx.points >= 0 ? `+${tx.points}` : tx.points}
                              </span>
                              <span className="text-[10px] text-slate-400 block uppercase font-semibold">{tx.type}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Visits and Notes Tab with Add Visit Note form */}
                {detailTab === "visits" && (
                  <div className="space-y-5">
                    {/* Add manual note form */}
                    <form onSubmit={handleLogVisitSubmit} className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200/50 dark:border-slate-800/50">
                      <Label htmlFor="visitNotes" className="text-xs font-semibold flex items-center gap-1 text-slate-700 dark:text-slate-350">
                        <MessageSquare className="w-4 h-4 text-blue-500" />
                        Log Manual Visit Note
                      </Label>
                      <div className="flex gap-2 items-end">
                        <Input 
                          id="visitNotes"
                          placeholder="e.g. Discussed bulk purchasing premium brackets" 
                          value={visitNotes}
                          onChange={(e) => setVisitNotes(e.target.value)}
                          required
                          className="flex-1 h-8.5 text-xs bg-white dark:bg-slate-950 border-slate-200"
                        />
                        <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white h-8.5 text-xs" disabled={loggingVisit}>
                          Log Notes
                        </Button>
                      </div>
                    </form>

                    {/* Timeline */}
                    {detailedCustomer.visits.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 text-xs">No visit logs recorded.</div>
                    ) : (
                      <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                        {detailedCustomer.visits.map((visit: any) => (
                          <div key={visit.id} className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200/50 dark:border-slate-800/50 text-xs space-y-1 hover:shadow-sm">
                            <span className="text-[10px] text-slate-400 font-mono block">{new Date(visit.visitDate).toLocaleString()}</span>
                            <p className="text-slate-700 dark:text-slate-300 font-medium">{visit.notes || "Recorded visit"}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                  <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Close Profile</Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
