"use server";

import { verifyActionPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export async function getAuditLogs() {
  try {
    // Audit logs are highly sensitive; verify manager/admin permissions
    const user = await verifyActionPermission("CONFIGURE_SETTINGS");
    const orgId = user.organizationId;

    const logs = await prisma.activityLog.findMany({
      where: { organizationId: orgId },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { timestamp: "desc" },
      take: 200, // Cap at latest 200 logs for rendering speed
    });

    return { 
      success: true, 
      logs: logs.map(l => ({
        id: l.id,
        action: l.action,
        details: l.details,
        ipAddress: l.ipAddress || "N/A",
        timestamp: l.timestamp,
        userName: l.user.name,
        userEmail: l.user.email,
        userRole: l.user.role,
      }))
    };
  } catch (error: any) {
    console.error("Error fetching audit logs:", error);
    return { success: false, error: error.message || "Failed to retrieve audit logs" };
  }
}
