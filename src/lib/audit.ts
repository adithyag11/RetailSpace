import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";

/**
 * Centrally registers user activities in the ActivityLog audit table.
 * Resolves the user session and client IP address dynamically.
 * 
 * @param action Short string describing the event (e.g. "Create Product")
 * @param details Optional detailed contextual information or payload dump
 * @param tx Optional Prisma transaction client for atomic execution context
 */
export async function logActivity(
  action: string,
  details?: string,
  tx?: Omit<Prisma.TransactionClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session?.user?.organizationId) {
      // Fallback/Silent skip if action occurs without authenticated session (e.g. initial setup)
      return;
    }

    let ipAddress = "127.0.0.1";
    try {
      const reqHeaders = await headers();
      ipAddress = reqHeaders.get("x-forwarded-for")?.split(",")[0] || reqHeaders.get("x-real-ip") || "127.0.0.1";
    } catch (e) {
      // Ignore if headers API is not accessible outside Next.js request boundary (like CLI scripts)
    }

    const dbClient = tx || prisma;
    await dbClient.activityLog.create({
      data: {
        organizationId: session.user.organizationId,
        userId: session.user.id,
        action,
        details,
        ipAddress,
      },
    });
  } catch (error) {
    console.error("Failed to write audit activity log:", error);
  }
}
