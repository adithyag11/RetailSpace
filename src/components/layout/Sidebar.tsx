"use client";

import Link from "next/link";
import { LayoutDashboard, Users, Package, Settings, PackageOpen, LogOut, Sun, Moon, ShoppingCart, Award, TrendingUp, FileText } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function Sidebar() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role || "CASHIER";

  useEffect(() => {
    setMounted(true);
  }, []);

  const isActive = (path: string) => {
    if (path === "/") {
      return pathname === "/";
    }
    return pathname === path || pathname?.startsWith(path + "/");
  };

  return (
    <div className="flex flex-col w-64 bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl text-slate-900 dark:text-white min-h-screen border-r border-slate-200 dark:border-slate-800 transition-colors z-20">
      <div className="flex items-center justify-center h-20 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl font-bold tracking-wider flex items-center gap-2">
          <PackageOpen className="w-6 h-6 text-blue-600 dark:text-blue-400 drop-shadow-sm" />
          <span className="bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-slate-400 bg-clip-text text-transparent">Workhorse</span>
        </h1>
      </div>
      <div className="flex-1 overflow-y-auto py-6">
        <nav className="flex flex-col px-4 gap-2">
          <Link href="/" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
            <LayoutDashboard className="w-5 h-5" />
            <span className="font-medium">Dashboard</span>
          </Link>
          <Link href="/sales" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/sales') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
            <ShoppingCart className="w-5 h-5" />
            <span className="font-medium">Sales & POS</span>
          </Link>
          {(role === "ADMIN" || role === "SUPER_ADMIN" || role === "STORE_MANAGER" || role === "CASHIER") && (
            <Link href="/customers" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/customers') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
              <Award className="w-5 h-5" />
              <span className="font-medium">Customers & Loyalty</span>
            </Link>
          )}
          {(role === "ADMIN" || role === "SUPER_ADMIN" || role === "STORE_MANAGER") && (
            <Link href="/staff" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/staff') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
              <Users className="w-5 h-5" />
              <span className="font-medium">Staff Management</span>
            </Link>
          )}
          {(role === "ADMIN" || role === "SUPER_ADMIN" || role === "STORE_MANAGER" || role === "INVENTORY_MANAGER") && (
            <Link href="/inventory" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/inventory') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
              <Package className="w-5 h-5" />
              <span className="font-medium">Inventory & Warehouse</span>
            </Link>
          )}
          {(role === "ADMIN" || role === "SUPER_ADMIN" || role === "STORE_MANAGER" || role === "ACCOUNTANT") && (
            <Link href="/financials" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/financials') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
              <TrendingUp className="w-5 h-5" />
              <span className="font-medium">Financials & Profits</span>
            </Link>
          )}
          {(role === "ADMIN" || role === "SUPER_ADMIN" || role === "STORE_MANAGER" || role === "ACCOUNTANT") && (
            <Link href="/reports" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/reports') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
              <FileText className="w-5 h-5" />
              <span className="font-medium">Reports & Analytics</span>
            </Link>
          )}
          <Link href="/settings" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive('/settings') ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:translate-x-1'}`}>
            <Settings className="w-5 h-5" />
            <span className="font-medium">Settings</span>
          </Link>
        </nav>
      </div>
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
        {mounted && (
          <button 
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="flex w-full items-center justify-between px-4 py-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white transition-colors group"
          >
            <span className="flex items-center gap-3 font-medium">
              {theme === "dark" ? <Sun className="w-5 h-5 group-hover:rotate-45 transition-transform" /> : <Moon className="w-5 h-5 group-hover:-rotate-12 transition-transform" />}
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </span>
          </button>
        )}
        <button 
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-3 px-4 py-3 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition-colors"
        >
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Sign Out</span>
        </button>
      </div>
    </div>
  );
}
