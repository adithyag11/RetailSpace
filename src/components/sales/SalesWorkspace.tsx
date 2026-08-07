"use client";

import { useState, useMemo, useEffect } from "react";
import { 
  ShoppingCart, Search, Plus, Minus, Trash2, 
  Store, User, CreditCard, ChevronRight, CheckCircle2, 
  AlertCircle, Receipt, ArrowRight, Loader2,
  X, Check, Coins, Award, Sparkles, Ticket
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { recordSale } from "@/actions/sale";
import { validateCoupon } from "@/actions/coupon";

interface InventoryItemData {
  locationId: string;
  quantity: number;
}

interface ProductData {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  inventoryItems: InventoryItemData[];
}

interface LocationData {
  id: string;
  name: string;
  type: string;
}

interface CustomerData {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  points: number;
  tier: string;
  lifetimeValue: number;
}

interface SalesWorkspaceProps {
  initialProducts: ProductData[];
  locations: LocationData[];
  initialCustomers: CustomerData[];
}

interface CartItem {
  product: ProductData;
  quantity: number;
}

export function SalesWorkspace({ initialProducts, locations, initialCustomers }: SalesWorkspaceProps) {
  // States
  const [products, setProducts] = useState<ProductData[]>(initialProducts);
  const [selectedLocationId, setSelectedLocationId] = useState<string>(
    locations.find(l => l.type === "STOREFRONT")?.id || locations[0]?.id || ""
  );
  
  // Offline states
  const [isOffline, setIsOffline] = useState(false);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [offlineQueueLength, setOfflineQueueLength] = useState(0);

  const syncOfflineSales = async () => {
    if (typeof window === "undefined" || !navigator.onLine) return;
    const queue = JSON.parse(localStorage.getItem("offline_sales_queue") || "[]");
    if (queue.length === 0) return;

    setSyncingOffline(true);
    let successCount = 0;
    const remainingQueue = [];

    for (const order of queue) {
      try {
        const res = await recordSale(order.data);
        if (res.success) {
          successCount++;
        } else {
          console.error("Failed to sync order:", res.error);
          remainingQueue.push(order);
        }
      } catch (err) {
        console.error("Network error during sync:", err);
        remainingQueue.push(order);
      }
    }

    localStorage.setItem("offline_sales_queue", JSON.stringify(remainingQueue));
    window.dispatchEvent(new Event("offline-queue-updated"));
    setSyncingOffline(false);

    if (successCount > 0) {
      alert(`Successfully synchronized ${successCount} offline transaction(s) with the cloud.`);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOffline(!navigator.onLine);
      
      const updateQueueLength = () => {
        const queue = JSON.parse(localStorage.getItem("offline_sales_queue") || "[]");
        setOfflineQueueLength(queue.length);
      };

      updateQueueLength();

      const handleOnline = () => {
        setIsOffline(false);
        syncOfflineSales();
      };
      
      const handleOffline = () => {
        setIsOffline(true);
      };

      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      window.addEventListener("offline-queue-updated", updateQueueLength);

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("offline-queue-updated", updateQueueLength);
      };
    }
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<any | null>(null);

  // CRM & Loyalty States
  const [customers, setCustomers] = useState<CustomerData[]>(initialCustomers);
  const [customerType, setCustomerType] = useState<"crm" | "guest">("crm");
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerData | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [redeemPoints, setRedeemPoints] = useState<number>(0);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  // Helper: Get product stock for selected location
  const getStock = (product: ProductData, locationId: string) => {
    const item = product.inventoryItems.find(i => i.locationId === locationId);
    return item ? item.quantity : 0;
  };

  // Categories
  const categories = useMemo(() => {
    const cats = new Set(products.map(p => p.category));
    return ["All", ...Array.from(cats)];
  }, [products]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.sku.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === "All" || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // Cart Handlers
  const addToCart = (product: ProductData) => {
    const availableStock = getStock(product, selectedLocationId);
    if (availableStock <= 0) return;

    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= availableStock) return prev; // Limit to stock
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart(prev => {
      const item = prev.find(i => i.product.id === productId);
      if (!item) return prev;

      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        return prev.filter(i => i.product.id !== productId);
      }

      const availableStock = getStock(item.product, selectedLocationId);
      if (newQty > availableStock) {
        return prev; // Limit to stock
      }

      return prev.map(i => i.product.id === productId ? { ...i, quantity: newQty } : i);
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(i => i.product.id !== productId));
  };

  // Calculations
  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  }, [cart]);

  // CRM & Loyalty Calculations
  const pointsDiscount = useMemo(() => {
    if (!selectedCustomer || customerType !== "crm") return 0;
    return redeemPoints * 0.10;
  }, [selectedCustomer, redeemPoints, customerType]);

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.discountType === "PERCENTAGE") {
      return (subtotal * appliedCoupon.discountValue) / 100;
    } else {
      return appliedCoupon.discountValue;
    }
  }, [appliedCoupon, subtotal]);

  const totalDiscount = useMemo(() => {
    return parseFloat(Math.min(subtotal, pointsDiscount + couponDiscount).toFixed(2));
  }, [subtotal, pointsDiscount, couponDiscount]);

  const tax = useMemo(() => {
    const discountedSubtotal = Math.max(0, subtotal - totalDiscount);
    return parseFloat((discountedSubtotal * 0.08).toFixed(2));
  }, [subtotal, totalDiscount]);

  const total = useMemo(() => {
    const discountedSubtotal = Math.max(0, subtotal - totalDiscount);
    return parseFloat((discountedSubtotal + tax).toFixed(2));
  }, [subtotal, totalDiscount, tax]);

  // CRM Constraints & Revalidation
  const maxRedeemablePoints = useMemo(() => {
    if (!selectedCustomer || customerType !== "crm") return 0;
    const maxDiscountAllowed = Math.max(0, subtotal - couponDiscount);
    const maxPointsNeeded = Math.floor(maxDiscountAllowed / 0.10);
    return Math.min(selectedCustomer.points, maxPointsNeeded);
  }, [selectedCustomer, subtotal, couponDiscount, customerType]);

  useEffect(() => {
    if (redeemPoints > maxRedeemablePoints) {
      setRedeemPoints(maxRedeemablePoints);
    }
  }, [maxRedeemablePoints, redeemPoints]);

  const checkCouponValidity = async (code: string, currentSubtotal: number) => {
    try {
      const res = await validateCoupon(code, currentSubtotal);
      if (res.success && res.coupon) {
        setAppliedCoupon(res.coupon);
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.error || "Coupon became invalid.");
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError("Coupon revalidation failed.");
    }
  };

  useEffect(() => {
    if (appliedCoupon) {
      checkCouponValidity(appliedCoupon.code, subtotal);
    }
  }, [subtotal]);

  // Customer List filtering for POS Search
  const filteredCustomersSearch = useMemo(() => {
    if (!customerSearchQuery.trim()) return [];
    return customers.filter(c => 
      c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
      (c.email && c.email.toLowerCase().includes(customerSearchQuery.toLowerCase())) ||
      (c.phone && c.phone.includes(customerSearchQuery))
    ).slice(0, 5);
  }, [customers, customerSearchQuery]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(couponCode, subtotal);
      if (res.success && res.coupon) {
        setAppliedCoupon(res.coupon);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.error || "Failed to validate coupon.");
      }
    } catch (err) {
      setCouponError("An error occurred while validating coupon.");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError(null);
  };

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case "BRONZE":
        return <Badge className="bg-amber-600/80 text-white border-none text-[10px]">Bronze</Badge>;
      case "SILVER":
        return <Badge className="bg-slate-400 text-white border-none text-[10px]">Silver</Badge>;
      case "GOLD":
        return <Badge className="bg-yellow-500 text-white border-none text-[10px] flex gap-1 items-center"><Sparkles className="w-2.5 h-2.5" /> Gold</Badge>;
      case "PLATINUM":
        return <Badge className="bg-blue-600 text-white border-none text-[10px] flex gap-1 items-center"><Award className="w-2.5 h-2.5" /> Platinum</Badge>;
      default:
        return <Badge variant="outline" className="text-[10px]">{tier}</Badge>;
    }
  };

  // Checkout Handler
  const handleCheckout = async () => {
    if (cart.length === 0 || !selectedLocationId) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    const itemsInput = cart.map(item => ({
      productId: item.product.id,
      quantity: item.quantity,
    }));

    const checkoutCustomerName = customerType === "crm" ? (selectedCustomer?.name || null) : (customerName.trim() || null);
    const salePayload = {
      locationId: selectedLocationId,
      customerName: checkoutCustomerName,
      items: itemsInput,
      customerId: customerType === "crm" ? (selectedCustomer?.id || null) : null,
      redeemPoints: customerType === "crm" ? redeemPoints : 0,
      couponCode: appliedCoupon?.code || null,
    };

    if (isOffline) {
      try {
        const mockId = `OFFLINE-${Math.random().toString(36).substring(2, 11).toUpperCase()}`;
        const mockSale = {
          id: mockId,
          customerName: checkoutCustomerName,
          totalAmount: total,
          createdAt: new Date(),
          items: cart.map((item, idx) => ({
            id: `item-${idx}`,
            productId: item.product.id,
            quantity: item.quantity,
            unitPrice: item.product.price,
            product: {
              name: item.product.name,
            }
          })),
        };

        // Save to local storage queue
        const queue = JSON.parse(localStorage.getItem("offline_sales_queue") || "[]");
        queue.push({
          id: mockId,
          data: salePayload,
          timestamp: new Date().toISOString(),
        });
        localStorage.setItem("offline_sales_queue", JSON.stringify(queue));
        window.dispatchEvent(new Event("offline-queue-updated"));

        // Decrement local inventory stock
        setProducts(prevProducts => {
          return prevProducts.map(p => {
            const soldItem = cart.find(c => c.product.id === p.id);
            if (soldItem) {
              return {
                ...p,
                inventoryItems: p.inventoryItems.map(ii => 
                  ii.locationId === selectedLocationId
                    ? { ...ii, quantity: Math.max(0, ii.quantity - soldItem.quantity) }
                    : ii
                )
              };
            }
            return p;
          });
        });

        // Show success screen
        setSuccessReceipt({
          ...mockSale,
          pointsEarned: Math.floor(total / 10),
          pointsRedeemed: customerType === "crm" ? redeemPoints : 0,
          couponDiscount: couponDiscount,
          pointsDiscount: pointsDiscount,
          totalDiscount: totalDiscount,
        });

        // Reset cart and checkout states
        setCart([]);
        setCustomerName("");
        setSelectedCustomer(null);
        setRedeemPoints(0);
        setAppliedCoupon(null);
        setCouponCode("");
        setCouponError(null);
      } catch (err) {
        setErrorMessage("Failed to cache transaction offline.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    try {
      const res = await recordSale(salePayload);

      if (res.success && res.sale) {
        setSuccessReceipt({
          ...res.sale,
          pointsEarned: Math.floor(res.sale.totalAmount / 10),
          pointsRedeemed: customerType === "crm" ? redeemPoints : 0,
          couponDiscount: couponDiscount,
          pointsDiscount: pointsDiscount,
          totalDiscount: totalDiscount,
        });
        
        // Update local stock quantities
        setProducts(prevProducts => {
          return prevProducts.map(p => {
            const soldItem = cart.find(c => c.product.id === p.id);
            if (soldItem) {
              return {
                ...p,
                inventoryItems: p.inventoryItems.map(ii => 
                  ii.locationId === selectedLocationId
                    ? { ...ii, quantity: Math.max(0, ii.quantity - soldItem.quantity) }
                    : ii
                )
              };
            }
            return p;
          });
        });

        // Update local customer points and tier
        if (customerType === "crm" && selectedCustomer) {
          const earned = Math.floor(res.sale.totalAmount / 10);
          const diff = earned - redeemPoints;
          setCustomers(prevCustomers => {
            return prevCustomers.map(c => {
              if (c.id === selectedCustomer.id) {
                const newPts = Math.max(0, c.points + diff);
                let newTier = "BRONZE";
                if (newPts >= 1000) newTier = "PLATINUM";
                else if (newPts >= 500) newTier = "GOLD";
                else if (newPts >= 100) newTier = "SILVER";
                return { ...c, points: newPts, tier: newTier };
              }
              return c;
            });
          });
        }

        // Reset cart and checkout states
        setCart([]);
        setCustomerName("");
        setSelectedCustomer(null);
        setRedeemPoints(0);
        setAppliedCoupon(null);
        setCouponCode("");
        setCouponError(null);
      } else {
        setErrorMessage(res.error || "Failed to process transaction.");
      }
    } catch (err) {
      setErrorMessage("An unexpected error occurred during checkout.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      
      {/* Offline Status Bar */}
      <div className="lg:col-span-12">
        <div className={`flex flex-col sm:flex-row items-center justify-between p-3.5 rounded-xl border backdrop-blur-xl transition-all ${
          isOffline 
            ? "bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-400" 
            : "bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-400"
        }`}>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <div className={`w-2.5 h-2.5 rounded-full ${isOffline ? "bg-amber-505 animate-pulse" : "bg-emerald-500"}`}></div>
            <span>{isOffline ? "Offline Mode Active - transactions will queue locally" : "POS Connected to Cloud Server"}</span>
          </div>
          
          {offlineQueueLength > 0 && (
            <div className="flex items-center gap-3 mt-2 sm:mt-0">
              <span className="text-xs font-bold bg-amber-500/20 px-2.5 py-1 rounded-lg">
                {offlineQueueLength} order(s) waiting to sync
              </span>
              {!isOffline && (
                <Button
                  size="sm"
                  onClick={syncOfflineSales}
                  disabled={syncingOffline}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  {syncingOffline ? "Syncing..." : "Sync Now"}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Product Catalog Pane */}
      <div className="lg:col-span-7 space-y-6">
        <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Product Catalog</CardTitle>
                <CardDescription className="text-slate-500 dark:text-slate-400">Select items to add to the checkout receipt.</CardDescription>
              </div>
              
              {/* Location Selector */}
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
                <Store className="w-4 h-4 text-slate-500 dark:text-slate-400 ml-2" />
                <select 
                  value={selectedLocationId} 
                  onChange={(e) => {
                    setSelectedLocationId(e.target.value);
                    setCart([]); // Clear cart when switching location to prevent stock mismatch
                  }}
                  className="bg-transparent text-sm font-semibold text-slate-700 dark:text-slate-200 focus:outline-none border-none py-1 pr-6 cursor-pointer"
                >
                  {locations.map(loc => (
                    <option key={loc.id} value={loc.id} className="dark:bg-slate-900">
                      {loc.name} ({loc.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input 
                  placeholder="Search products by name or SKU..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 rounded-xl bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 focus-visible:ring-blue-500"
                />
              </div>
              
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border ${
                      selectedCategory === cat 
                        ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-600/10" 
                        : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Catalog Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[550px] overflow-y-auto pr-2">
              {filteredProducts.length > 0 ? (
                filteredProducts.map(prod => {
                  const stock = getStock(prod, selectedLocationId);
                  const isOutOfStock = stock <= 0;
                  const cartItem = cart.find(c => c.product.id === prod.id);
                  const qtyInCart = cartItem?.quantity || 0;
                  const displayStock = Math.max(0, stock - qtyInCart);

                  return (
                    <div 
                      key={prod.id}
                      onClick={() => !isOutOfStock && displayStock > 0 && addToCart(prod)}
                      className={`group p-4 rounded-xl border transition-all duration-300 text-left relative flex flex-col justify-between ${
                        isOutOfStock || displayStock === 0
                          ? "bg-slate-50 dark:bg-slate-900/30 border-slate-100 dark:border-slate-850 opacity-60 cursor-not-allowed"
                          : "bg-white dark:bg-slate-950 border-slate-200/80 dark:border-slate-800/80 hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-md cursor-pointer hover:-translate-y-0.5"
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400">
                            {prod.category}
                          </span>
                          <span className="text-xs text-slate-400 font-mono tracking-tight">{prod.sku}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white mt-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {prod.name}
                        </h4>
                      </div>
                      
                      <div className="flex items-center justify-between mt-4">
                        <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                          ${prod.price.toFixed(2)}
                        </div>
                        
                        <div className="text-right">
                          {isOutOfStock ? (
                            <span className="text-xs font-bold text-red-500">Out of Stock</span>
                          ) : displayStock === 0 ? (
                            <span className="text-xs font-bold text-amber-500">Max in Cart ({stock})</span>
                          ) : (
                            <span className={`text-xs font-semibold ${displayStock < 10 ? "text-amber-500" : "text-slate-500 dark:text-slate-400"}`}>
                              Stock: {displayStock}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {qtyInCart > 0 && (
                        <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center border-2 border-white dark:border-slate-950 shadow-md">
                          {qtyInCart}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="col-span-full py-12 text-center text-slate-500 dark:text-slate-400">
                  No products found matching your search.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cart & Checkout Pane */}
      <div className="lg:col-span-5 space-y-6">
        <Card className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
          <CardHeader className="border-b border-slate-200/50 dark:border-slate-800/50 pb-4">
            <CardTitle className="text-xl font-bold flex items-center gap-2 text-slate-900 dark:text-white">
              <ShoppingCart className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Checkout Cart
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400">Manage checkout items and record the sale.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            
            {/* Customer Information Switcher */}
            <div className="space-y-3 mb-6">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Customer Identification</Label>
              
              <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/50 dark:border-slate-800/50 w-full">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerType("crm");
                    setCustomerName("");
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    customerType === "crm"
                      ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  CRM Customer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerType("guest");
                    setSelectedCustomer(null);
                    setRedeemPoints(0);
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    customerType === "guest"
                      ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Guest Checkout
                </button>
              </div>

              {customerType === "crm" ? (
                selectedCustomer ? (
                  <div className="space-y-3">
                    {/* Selected Customer Profile Card */}
                    <div className="p-3.5 bg-slate-100/50 dark:bg-slate-950/30 border border-slate-200/60 dark:border-slate-800/60 rounded-xl flex items-center justify-between gap-4 animate-in fade-in">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="font-bold text-sm text-slate-900 dark:text-white truncate">{selectedCustomer.name}</h5>
                          {getTierBadge(selectedCustomer.tier)}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">{selectedCustomer.email || selectedCustomer.phone || "No contact info"}</p>
                        <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-2">
                          <Coins className="w-3.5 h-3.5" />
                          <span>{selectedCustomer.points} pt Available</span>
                          <span className="text-slate-400 font-medium ml-1">(${ (selectedCustomer.points * 0.10).toFixed(2) } discount value)</span>
                        </div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setSelectedCustomer(null);
                          setRedeemPoints(0);
                        }}
                        className="w-7 h-7 text-slate-450 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    {/* Points Redemption Slider / Input */}
                    {selectedCustomer.points > 0 && (
                      <div className="p-3.5 bg-blue-50/25 dark:bg-blue-950/10 border border-blue-100/50 dark:border-blue-900/20 rounded-xl space-y-2 animate-in slide-in-from-top-2 duration-300">
                        <Label htmlFor="redeemPoints" className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                          <Coins className="w-3.5 h-3.5 text-blue-500" />
                          Redeem Points (Max {maxRedeemablePoints})
                        </Label>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input
                              id="redeemPoints"
                              type="number"
                              placeholder="0"
                              min={0}
                              max={maxRedeemablePoints}
                              value={redeemPoints || ""}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                if (isNaN(val) || val <= 0) {
                                  setRedeemPoints(0);
                                } else {
                                  setRedeemPoints(Math.min(val, maxRedeemablePoints));
                                }
                              }}
                              className="bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-sm h-9"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-blue-600 dark:text-blue-400">
                              = ${ (redeemPoints * 0.10).toFixed(2) }
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRedeemPoints(maxRedeemablePoints)}
                            className="h-9 text-xs font-bold border-blue-200 hover:bg-blue-50/55 text-blue-600 dark:border-blue-800 dark:hover:bg-blue-950/30"
                            disabled={maxRedeemablePoints === 0 || redeemPoints === maxRedeemablePoints}
                          >
                            Redeem Max
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 relative">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input
                        placeholder="Search customer directory..."
                        value={customerSearchQuery}
                        onChange={(e) => setCustomerSearchQuery(e.target.value)}
                        className="pl-10 rounded-xl bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 focus-visible:ring-blue-500"
                      />
                    </div>
                    
                    {filteredCustomersSearch.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-30 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredCustomersSearch.map(cust => (
                          <div
                            key={cust.id}
                            onClick={() => {
                              setSelectedCustomer(cust);
                              setCustomerSearchQuery("");
                            }}
                            className="p-3 hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer flex justify-between items-center transition-colors text-left"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white">{cust.name}</p>
                              <p className="text-[10px] text-slate-400">{cust.email || cust.phone || "No contact info"}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {getTierBadge(cust.tier)}
                              <span className="text-[10px] font-bold text-slate-650 dark:text-slate-350">{cust.points} pt</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {customerSearchQuery.trim() && filteredCustomersSearch.length === 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 p-3 text-center text-[11px] text-slate-500 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-30">
                        No registered customers matching "{customerSearchQuery}"
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input 
                    id="customerName"
                    placeholder="Enter guest customer name (optional)" 
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="pl-10 rounded-xl bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                  />
                </div>
              )}
            </div>

            {/* Cart Items List */}
            <div className="space-y-4 max-h-[260px] overflow-y-auto pr-1 mb-6 border-b border-slate-100 dark:border-slate-850 pb-6 scrollbar-none">
              {cart.length > 0 ? (
                cart.map(item => (
                  <div key={item.product.id} className="flex items-center justify-between gap-4 p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200/60 dark:border-slate-800/60 transition-all hover:shadow-sm">
                    <div className="flex-1 min-w-0">
                      <h5 className="font-semibold text-slate-900 dark:text-white truncate text-xs">{item.product.name}</h5>
                      <p className="text-[10px] text-slate-400 font-medium">${item.product.price.toFixed(2)} each</p>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => updateCartQuantity(item.product.id, -1)}
                        className="w-7 h-7 rounded-lg border-slate-200 dark:border-slate-800"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </Button>
                      <span className="w-5 text-center font-bold text-xs text-slate-900 dark:text-white">
                        {item.quantity}
                      </span>
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => updateCartQuantity(item.product.id, 1)}
                        className="w-7 h-7 rounded-lg border-slate-200 dark:border-slate-800"
                        disabled={item.quantity >= getStock(item.product, selectedLocationId)}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeFromCart(item.product.id)}
                        className="w-7 h-7 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
                  Your cart is empty. Click products from the catalog to add them.
                </div>
              )}
            </div>

            {/* Coupon Code Entry */}
            <div className="space-y-2 mb-6 pb-6 border-b border-slate-100 dark:border-slate-850">
              <Label htmlFor="couponCode" className="text-xs font-bold uppercase tracking-wider text-slate-550 dark:text-slate-400 flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-blue-500" />
                Promo / Reward Coupon
              </Label>
              
              {!appliedCoupon ? (
                <div className="flex gap-2">
                  <Input 
                    id="couponCode"
                    placeholder="Enter coupon code (e.g. WELCOME10)" 
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value);
                      setCouponError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoupon();
                      }
                    }}
                    className="font-mono uppercase bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs h-9"
                  />
                  <Button 
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={!couponCode.trim() || isValidatingCoupon || cart.length === 0}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold h-9 px-4 shrink-0"
                  >
                    {isValidatingCoupon ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply"}
                  </Button>
                </div>
              ) : (
                <div className="p-2.5 bg-emerald-50/30 dark:bg-emerald-950/10 border border-emerald-100/50 dark:border-emerald-900/25 rounded-xl flex items-center justify-between gap-3 animate-in fade-in">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-450">
                    <Check className="w-4 h-4 text-emerald-500" />
                    <span>
                      Coupon <span className="font-mono uppercase text-sm font-extrabold">{appliedCoupon.code}</span> applied:
                      {appliedCoupon.discountType === "PERCENTAGE" ? ` ${appliedCoupon.discountValue}% Off` : ` $${appliedCoupon.discountValue.toFixed(2)} Off`}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleRemoveCoupon}
                    className="w-6 h-6 text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-250 hover:bg-emerald-100/30 rounded-lg shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}

              {couponError && (
                <p className="text-[11px] text-red-500 font-semibold mt-1 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {couponError}
                </p>
              )}
            </div>

            {/* Price Summary */}
            <div className="space-y-3 bg-slate-50 dark:bg-slate-950/50 p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/60 mb-6">
              <div className="flex justify-between text-xs text-slate-550 dark:text-slate-400 font-medium">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              
              {pointsDiscount > 0 && (
                <div className="flex justify-between text-xs text-red-500 font-semibold animate-in slide-in-from-top-1">
                  <span className="flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    Points discount ({redeemPoints} pt)
                  </span>
                  <span>-${pointsDiscount.toFixed(2)}</span>
                </div>
              )}

              {couponDiscount > 0 && (
                <div className="flex justify-between text-xs text-red-500 font-semibold animate-in slide-in-from-top-1">
                  <span className="flex items-center gap-1">
                    <Ticket className="w-3.5 h-3.5" />
                    Coupon discount
                  </span>
                  <span>-${couponDiscount.toFixed(2)}</span>
                </div>
              )}

              {totalDiscount > 0 && (
                <div className="flex justify-between text-xs font-bold text-red-600 dark:text-red-400 border-t border-slate-200/50 dark:border-slate-800/50 pt-2">
                  <span>Total Discount</span>
                  <span>-${totalDiscount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-xs text-slate-550 dark:text-slate-400 font-medium border-t border-slate-200/50 dark:border-slate-800/50 pt-2">
                <span>Sales Tax (8%)</span>
                <span>${tax.toFixed(2)}</span>
              </div>
              
              <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-3 mt-1">
                <span>Total Amount</span>
                <span className="text-base text-blue-600 dark:text-blue-400">${total.toFixed(2)}</span>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-xs font-semibold mb-4 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Submit Button */}
            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-6 rounded-xl font-bold tracking-wide shadow-lg shadow-blue-600/20 transition-all hover:shadow-xl hover:shadow-blue-600/30 flex items-center justify-center gap-2 cursor-pointer"
              disabled={cart.length === 0 || isSubmitting}
              onClick={handleCheckout}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  Processing Checkout...
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5" />
                  Submit Payment & Print
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </Button>

          </CardContent>
        </Card>
      </div>

      {/* SUCCESS RECEIPT MODAL */}
      {successReceipt && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 text-center bg-emerald-50 dark:bg-emerald-950/30 border-b border-slate-100 dark:border-slate-800/80">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center text-emerald-600 dark:text-emerald-300 mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">Transaction Success</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Receipt generated successfully</p>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="text-left">
                  <p className="text-xs font-semibold text-slate-400">RECEIPT ID</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{successReceipt.id.slice(0, 8).toUpperCase()}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-400">DATE</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{new Date(successReceipt.createdAt).toLocaleString()}</p>
                </div>
              </div>

              {successReceipt.customerName && (
                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-850 pb-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-400">CUSTOMER</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{successReceipt.customerName}</p>
                  </div>
                  {successReceipt.pointsEarned !== undefined && successReceipt.pointsEarned > 0 && (
                    <div className="text-right">
                      <p className="text-[10px] font-semibold text-slate-400">LOYALTY ACTION</p>
                      <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 justify-end"><Coins className="w-3.5 h-3.5" /> +{successReceipt.pointsEarned} pt</p>
                      {successReceipt.pointsRedeemed > 0 && (
                        <p className="text-[10px] text-red-500 font-semibold">-{successReceipt.pointsRedeemed} pt Redeemed</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Items List */}
              <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <p className="text-xs font-semibold text-slate-400">ITEMS PURCHASED</p>
                <div className="max-h-[150px] overflow-y-auto space-y-2 pr-1 scrollbar-none">
                  {successReceipt.items?.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm font-medium">
                      <span className="text-slate-605 dark:text-slate-350 text-xs">
                        {item.product?.name || "Product"} <span className="text-xs text-slate-400">x{item.quantity}</span>
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">${(item.unitPrice * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Discounts Section */}
              {successReceipt.totalDiscount > 0 && (
                <div className="space-y-1.5 border-b border-slate-100 dark:border-slate-850 pb-3 animate-in fade-in">
                  <p className="text-xs font-semibold text-slate-400">DISCOUNTS APPLIED</p>
                  {successReceipt.pointsDiscount > 0 && (
                    <div className="flex justify-between text-xs font-semibold text-red-500">
                      <span>Points Redeemed Discount</span>
                      <span>-${successReceipt.pointsDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  {successReceipt.couponDiscount > 0 && (
                    <div className="flex justify-between text-xs font-semibold text-red-500">
                      <span>Coupon Discount ({successReceipt.couponCode})</span>
                      <span>-${successReceipt.couponDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs font-bold text-red-650 dark:text-red-400 border-t border-slate-100 dark:border-slate-800 pt-1.5">
                    <span>Total Discount</span>
                    <span>-${successReceipt.totalDiscount.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {/* Receipt Total */}
              <div className="flex justify-between items-center pt-2">
                <span className="text-base font-bold text-slate-900 dark:text-white">Receipt Total</span>
                <span className="text-xl font-black text-blue-600 dark:text-blue-400">${successReceipt.totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="p-6 bg-slate-50 dark:bg-slate-950/20 border-t border-slate-100 dark:border-slate-800/80 flex justify-end gap-2">
              <Button
                onClick={() => setSuccessReceipt(null)}
                className="bg-blue-600 hover:bg-blue-700 text-white w-full rounded-xl py-5 font-semibold"
              >
                Close Receipt
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
