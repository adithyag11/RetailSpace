import { Bell, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function Header() {
  return (
    <header className="h-20 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl flex items-center justify-between px-8 z-10">
      <div className="flex items-center w-full max-w-md group">
        <div className="relative w-full transition-all group-hover:drop-shadow-sm">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
          <Input 
            type="text" 
            placeholder="Search inventory, staff, or shipments..." 
            className="pl-11 bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 dark:text-white focus-visible:ring-blue-500 focus-visible:bg-white dark:focus-visible:bg-slate-900 rounded-full w-full h-10 transition-all"
          />
        </div>
      </div>
      
      <div className="flex items-center gap-6">
        <button className="relative p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
          <Bell className="w-5 h-5" />
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white dark:ring-slate-950"></span>
        </button>
        
        <div className="flex items-center gap-3 border-l border-slate-200 dark:border-slate-800 pl-6 cursor-pointer group">
          <div className="text-right hidden sm:block group-hover:opacity-80 transition-opacity">
            <p className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">Admin User</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Store Manager</p>
          </div>
          <Avatar className="ring-2 ring-transparent group-hover:ring-blue-500 transition-all cursor-pointer">
            <AvatarImage src="https://i.pravatar.cc/150?img=11" alt="Admin" />
            <AvatarFallback className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">AD</AvatarFallback>
          </Avatar>
        </div>
      </div>
    </header>
  );
}
