import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { format, isToday, isTomorrow, isPast, isFuture } from "date-fns";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

import { DeleteShiftButton } from "./DeleteShiftButton";

export async function ShiftCalendar() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");
  const orgId = session.user.organizationId;

  const upcomingShifts = await prisma.shift.findMany({
    where: {
      organizationId: orgId,
      endTime: { gte: new Date() }, // Active or Upcoming
    },
    include: { user: true },
    orderBy: { startTime: 'asc' },
    take: 5
  });

  const shifts = upcomingShifts.map((shift) => {
    let dateStr = format(shift.startTime, "MMM d, yyyy");
    if (isToday(shift.startTime)) dateStr = "Today";
    else if (isTomorrow(shift.startTime)) dateStr = "Tomorrow";

    let status = "Scheduled";
    if (isPast(shift.startTime) && isFuture(shift.endTime)) {
      status = "Active";
    } else if (isToday(shift.startTime) && isFuture(shift.startTime)) {
      status = "Upcoming";
    }

    return {
      id: shift.id,
      name: shift.user.name,
      role: shift.user.role.replace("_", " "),
      time: `${format(shift.startTime, "hh:mm a")} - ${format(shift.endTime, "hh:mm a")}`,
      date: dateStr,
      status: status
    };
  });

  return (
    <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-xl shadow-lg overflow-hidden flex flex-col h-full">
      <div className="p-6 border-b border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between">
        <h3 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-blue-500" />
          Shift Roster
        </h3>
      </div>
      <div className="p-4 flex-1 overflow-y-auto">
        <div className="space-y-4">
          {shifts.length > 0 ? shifts.map((shift) => (
            <div key={shift.id} className="group flex items-start justify-between p-3 rounded-lg border border-slate-200/60 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors relative">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10 border border-slate-200 dark:border-slate-700 group-hover:border-blue-300 transition-colors">
                  <AvatarFallback className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 font-medium">
                    {shift.name.split(" ").map(n => n[0]).join("")}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{shift.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{shift.role}</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-end gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {shift.time}
                  </div>
                  <DeleteShiftButton id={shift.id} />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <span className="text-[10px] text-slate-400 font-medium">{shift.date}</span>
                  <Badge variant="outline" className={
                    shift.status === "Active" ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 shadow-sm" :
                    shift.status === "Upcoming" ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800 shadow-sm" :
                    "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 shadow-sm"
                  }>
                    {shift.status}
                  </Badge>
                </div>
              </div>
            </div>
          )) : (
            <div className="text-center text-slate-500 text-sm mt-10">No upcoming shifts</div>
          )}
        </div>
      </div>
    </div>
  );
}
