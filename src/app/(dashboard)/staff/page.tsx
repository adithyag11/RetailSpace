import { StaffWorkspace } from "@/components/staff/StaffWorkspace";
import { AttendanceItemProp } from "@/components/staff/AttendanceTable";
import { prisma } from "@/lib/prisma";
import { format } from "date-fns";
import { verifyActionPermission } from "@/lib/permissions";

export default async function StaffPage() {
  // Enforce server-level RBAC block
  const currentUser = await verifyActionPermission("MANAGE_USERS");
  const orgId = currentUser.organizationId;

  // Fetch staff scheduleable members
  const staffMembers = await prisma.user.findMany({
    where: { organizationId: orgId, role: { not: "ADMIN" } }
  });

  // Fetch all users in the organization for staff management
  const allUsers = await prisma.user.findMany({
    where: { organizationId: orgId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' }
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const attendanceLogs = await prisma.attendanceLog.findMany({
    where: {
      organizationId: orgId,
      clockIn: {
        gte: today,
      }
    },
    include: { user: true },
    orderBy: { clockIn: 'desc' }
  });

  const tableData: AttendanceItemProp[] = attendanceLogs.map(log => {
    let status = "Completed";
    if (!log.clockOut) {
      status = "On Shift";
    }
    // Simple logic for late: if clockIn is after 9 AM
    else if (log.clockIn.getHours() > 9) {
      status = "Late";
    }

    return {
      id: log.id,
      name: log.user.name,
      role: log.user.role.replace("_", " "),
      date: format(log.clockIn, "yyyy-MM-dd"),
      clockIn: format(log.clockIn, "hh:mm a"),
      clockOut: log.clockOut ? format(log.clockOut, "hh:mm a") : "-",
      status: status,
      hours: log.totalHours ? `${log.totalHours}h` : "-",
    };
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Staff Management</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Monitor attendance, shifts, and staff directory settings.</p>
      </div>

      <StaffWorkspace
        initialAttendanceData={tableData}
        staffMembers={staffMembers}
        allUsers={allUsers}
        currentUserId={currentUser.id}
      />
    </div>
  );
}
