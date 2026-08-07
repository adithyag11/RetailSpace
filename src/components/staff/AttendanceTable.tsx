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
import { Search, Filter, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export type AttendanceItemProp = {
  id: string;
  name: string;
  role: string;
  date: string;
  clockIn: string;
  clockOut: string;
  status: string;
  hours: string;
};

export function AttendanceTable({ initialData = [] }: { initialData?: AttendanceItemProp[] }) {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredData = initialData.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="relative w-full max-w-sm group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 group-hover:text-blue-500 transition-colors" />
          <Input 
            placeholder="Search by Name or Role..." 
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
              <TableHead className="text-slate-600 dark:text-slate-400">Employee Name</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Role</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Date</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Clock In</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Clock Out</TableHead>
              <TableHead className="text-slate-600 dark:text-slate-400">Total Hours</TableHead>
              <TableHead className="text-center text-slate-600 dark:text-slate-400">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center h-24 text-slate-500 dark:text-slate-400">
                  No records found.
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((item) => {
                return (
                  <TableRow key={item.id} className="transition-colors border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <TableCell className="font-semibold text-slate-900 dark:text-white">{item.name}</TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-300">{item.role}</TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-300">{item.date}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <Clock className="w-3.5 h-3.5" />
                        {item.clockIn}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        {item.clockOut !== "-" && <Clock className="w-3.5 h-3.5" />}
                        {item.clockOut}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium text-slate-700 dark:text-slate-300">{item.hours}</TableCell>
                    <TableCell className="text-center">
                      {item.status === "On Shift" ? (
                        <Badge className="bg-blue-500 hover:bg-blue-600 text-white border-transparent shadow-sm">On Shift</Badge>
                      ) : item.status === "Late" ? (
                        <Badge className="bg-amber-500 hover:bg-amber-600 text-white border-transparent shadow-sm">Late</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-slate-100 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">Completed</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
        <div>Showing {filteredData.length} of {initialData.length} records</div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60">Previous</Button>
          <Button variant="outline" size="sm" className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800">Next</Button>
        </div>
      </div>
    </div>
  );
}
