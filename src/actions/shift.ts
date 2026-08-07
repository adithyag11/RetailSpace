"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";
import { format } from "date-fns";

export async function createShift(data: {
  userId: string;
  startTime: Date;
  endTime: Date;
}) {
  try {
    const user = await verifyActionPermission("MANAGE_USERS");
    const orgId = user.organizationId;

    const staffMember = await prisma.user.findFirst({
      where: { id: data.userId, organizationId: orgId },
    });

    if (!staffMember) {
      return { success: false, error: "Staff member not found" };
    }

    const shift = await prisma.shift.create({
      data: {
        organizationId: orgId,
        userId: data.userId,
        startTime: data.startTime,
        endTime: data.endTime,
        status: "SCHEDULED",
      },
    });

    const startStr = format(new Date(data.startTime), "yyyy-MM-dd hh:mm a");
    const endStr = format(new Date(data.endTime), "hh:mm a");

    await logActivity(
      "Scheduled shift",
      `Scheduled shift for ${staffMember.name} from ${startStr} to ${endStr}`
    );

    revalidatePath("/staff");
    return { success: true, shift };
  } catch (error: any) {
    console.error("Error creating shift:", error);
    return { success: false, error: error.message || "Failed to create shift" };
  }
}

export async function deleteShift(id: string) {
  try {
    const user = await verifyActionPermission("MANAGE_USERS");
    const orgId = user.organizationId;
    
    const existing = await prisma.shift.findUnique({ 
      where: { id },
      include: { user: true }
    });

    if (!existing || existing.organizationId !== orgId) {
      return { success: false, error: "Shift not found" };
    }

    await prisma.shift.delete({
      where: { id },
    });

    const startStr = format(new Date(existing.startTime), "yyyy-MM-dd hh:mm a");

    await logActivity(
      "Deleted shift",
      `Deleted scheduled shift for ${existing.user.name} on ${startStr}`
    );

    revalidatePath("/staff");
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting shift:", error);
    return { success: false, error: error.message || "Failed to delete shift" };
  }
}
