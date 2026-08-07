import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { prisma } from "@/lib/prisma";
import { formatDistanceToNow } from "date-fns";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export async function ActivityFeed() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.organizationId) return redirect("/login");
  const orgId = session.user.organizationId;

  const activities = await prisma.activityLog.findMany({
    where: { organizationId: orgId },
    take: 8,
    orderBy: { timestamp: "desc" },
    include: { user: true }
  });

  return (
    <Card className="col-span-4 lg:col-span-2 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-slate-200/60 dark:border-slate-800/60 shadow-lg">
      <CardHeader>
        <CardTitle className="text-slate-900 dark:text-white tracking-tight">Recent Activity</CardTitle>
        <CardDescription className="text-slate-500 dark:text-slate-400">Latest actions across the store.</CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-4">
            {activities.length > 0 ? activities.map((activity) => (
              <div key={activity.id} className="group flex items-start gap-4 p-3 rounded-xl transition-all duration-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer">
                <Avatar className="h-9 w-9 ring-2 ring-transparent group-hover:ring-blue-500 transition-all">
                  <AvatarFallback className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                    {activity.user?.name?.charAt(0) || "S"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-semibold leading-none text-slate-900 dark:text-white">
                    {activity.user?.name || "System"} <span className="font-normal text-slate-500 dark:text-slate-400">{activity.action}</span>
                  </p>
                  {activity.details && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {activity.details}
                    </p>
                  )}
                </div>
                <div className="text-xs text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                  {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
                </div>
              </div>
            )) : (
              <div className="text-center text-slate-500 text-sm mt-10">No recent activity</div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
