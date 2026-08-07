"use client";

import { useState } from "react";
import { 
  Users, 
  Clock, 
  CalendarDays, 
  ShieldAlert, 
  Trash2, 
  CheckCircle2, 
  Calendar,
  AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddShiftDialog } from "@/components/staff/AddShiftDialog";
import { AddStaffDialog } from "@/components/staff/AddStaffDialog";
import { AttendanceTable, AttendanceItemProp } from "@/components/staff/AttendanceTable";
import { ShiftCalendar } from "@/components/staff/ShiftCalendar";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateOrganizationUserRole, deleteOrganizationUser } from "@/actions/user";

type Tab = "attendance" | "accounts";

interface StaffWorkspaceProps {
  initialAttendanceData: AttendanceItemProp[];
  staffMembers: any[];
  allUsers: any[];
  currentUserId: string;
}

export function StaffWorkspace({
  initialAttendanceData,
  staffMembers,
  allUsers,
  currentUserId,
}: StaffWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<Tab>("attendance");
  const [users, setUsers] = useState<any[]>(allUsers);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const totalStaff = staffMembers.length;
  const onShift = initialAttendanceData.filter(log => log.status === "On Shift").length;
  const lateOrAbsent = totalStaff - initialAttendanceData.length > 0 ? 2 : 0; 
  const onLeave = 3;

  const handleRoleChange = async (userId: string, newRole: string) => {
    setError("");
    setSuccess("");
    try {
      const res = await updateOrganizationUserRole(userId, newRole);
      if (res.success) {
        setSuccess("User role updated successfully.");
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
        );
      } else {
        setError(res.error || "Failed to update user role");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!confirm(`Are you sure you want to permanently delete user account for "${userName}"?`)) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      const res = await deleteOrganizationUser(userId);
      if (res.success) {
        setSuccess("User account deleted successfully.");
        setUsers((prev) => prev.filter((u) => u.id !== userId));
      } else {
        setError(res.error || "Failed to delete user");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    }
  };

  const reloadUsers = async () => {
    const { getOrganizationUsers } = await import("@/actions/user");
    const res = await getOrganizationUsers();
    if (res.success && res.users) {
      setUsers(res.users);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header controls & Tab Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Sub-tab selection */}
        <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl max-w-fit border border-slate-200/40 dark:border-slate-800/40 shadow-inner">
          <button
            onClick={() => setActiveTab("attendance")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "attendance"
                ? "bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200/40 dark:border-slate-800/40"
                : "text-slate-600 dark:text-slate-450 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Shifts & Attendance
          </button>
          <button
            onClick={() => setActiveTab("accounts")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "accounts"
                ? "bg-white dark:bg-slate-950 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200/40 dark:border-slate-800/40"
                : "text-slate-600 dark:text-slate-450 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Staff Accounts
          </button>
        </div>

        {/* Global Dialog Actions */}
        <div className="flex items-center gap-2">
          {activeTab === "attendance" ? (
            <AddShiftDialog staffMembers={staffMembers} />
          ) : (
            <AddStaffDialog onSuccess={reloadUsers} />
          )}
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 flex items-start gap-3 animate-in fade-in">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 flex items-start gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{success}</span>
        </div>
      )}

      {/* View Content */}
      {activeTab === "attendance" ? (
        <div className="space-y-8">
          {/* Attendance Analytics Metrics */}
          <div className="grid gap-6 grid-cols-1 md:grid-cols-4">
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md transition-all hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 rounded-lg">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Total Staff</h3>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tracking-tight">{totalStaff}</p>
                </div>
              </div>
            </div>
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md transition-all hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 rounded-lg">
                  <div className="w-6 h-6 flex items-center justify-center font-bold">✓</div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">On Shift</h3>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tracking-tight">{onShift}</p>
                </div>
              </div>
            </div>
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md border-l-4 border-l-amber-500 transition-all hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 rounded-lg">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Late / Absent</h3>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tracking-tight">{lateOrAbsent}</p>
                </div>
              </div>
            </div>
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-6 shadow-md transition-all hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg">
                  <CalendarDays className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">On Leave</h3>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tracking-tight">{onLeave}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Attendance Log Table and Calendar */}
          <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">Today's Attendance Log</h3>
              <AttendanceTable initialData={initialAttendanceData} />
            </div>
            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">Upcoming Shifts</h3>
              <ShiftCalendar />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl shadow-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30">
                  <TableHead className="text-slate-600 dark:text-slate-400">Name</TableHead>
                  <TableHead className="text-slate-600 dark:text-slate-400">Email Address</TableHead>
                  <TableHead className="text-slate-600 dark:text-slate-400">Access Role</TableHead>
                  <TableHead className="text-slate-600 dark:text-slate-400">Created At</TableHead>
                  <TableHead className="text-right text-slate-600 dark:text-slate-400">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((staff) => {
                  const isSelf = staff.id === currentUserId;
                  return (
                    <TableRow key={staff.id} className="transition-colors border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <TableCell className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        {staff.name}
                        {isSelf && (
                          <span className="px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-450 border border-blue-200/30">
                            You
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-slate-650 dark:text-slate-300 font-mono text-xs">{staff.email}</TableCell>
                      <TableCell>
                        <Select 
                          value={staff.role} 
                          onValueChange={(val) => handleRoleChange(staff.id, val)}
                          disabled={isSelf}
                        >
                          <SelectTrigger className="h-8 max-w-[170px] text-xs">
                            <SelectValue placeholder={staff.role} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="CASHIER">Cashier</SelectItem>
                            <SelectItem value="ACCOUNTANT">Accountant</SelectItem>
                            <SelectItem value="INVENTORY_MANAGER">Inventory Manager</SelectItem>
                            <SelectItem value="STORE_MANAGER">Store Manager</SelectItem>
                            <SelectItem value="ADMIN">Administrator</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-slate-500 dark:text-slate-400 text-xs">
                        {new Date(staff.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSelf}
                          onClick={() => handleDeleteUser(staff.id, staff.name)}
                          className="hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 transition-colors"
                          title="Delete staff account"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
                      No staff accounts found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
