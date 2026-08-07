"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyActionPermission } from "@/lib/permissions";
import { logActivity } from "@/lib/audit";
import bcrypt from "bcryptjs";

export async function getOrganizationUsers() {
  try {
    const user = await verifyActionPermission("MANAGE_USERS");
    const orgId = user.organizationId;

    const users = await prisma.user.findMany({
      where: { organizationId: orgId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, users };
  } catch (error: any) {
    console.error("Error fetching organization users:", error);
    return { success: false, error: error.message || "Failed to load staff list" };
  }
}

export async function createOrganizationUser(data: {
  name: string;
  email: string;
  passwordHash: string; // Plain password sent from form, will hash here
  role: string;
}) {
  try {
    const manager = await verifyActionPermission("MANAGE_USERS");
    const orgId = manager.organizationId;

    const normalizedEmail = data.email.toLowerCase().trim();
    const normalizedName = data.name.trim();

    if (!normalizedName || !normalizedEmail || !data.passwordHash) {
      return { success: false, error: "Missing required fields" };
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return { success: false, error: "A user with this email address already exists" };
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.passwordHash, salt);

    const newUser = await prisma.user.create({
      data: {
        organizationId: orgId,
        name: normalizedName,
        email: normalizedEmail,
        passwordHash,
        role: data.role.toUpperCase(),
      },
    });

    await logActivity(
      "Created staff account",
      `Created user account for ${newUser.name} (${newUser.email}) with role ${newUser.role}`
    );

    revalidatePath("/staff");
    return { success: true, userId: newUser.id };
  } catch (error: any) {
    console.error("Error creating organization user:", error);
    return { success: false, error: error.message || "Failed to create staff account" };
  }
}

export async function updateOrganizationUserRole(id: string, role: string) {
  try {
    const manager = await verifyActionPermission("MANAGE_USERS");
    const orgId = manager.organizationId;
    const currentUserId = manager.id;

    if (id === currentUserId) {
      return { success: false, error: "You cannot modify your own role. Please ask another Administrator." };
    }

    const existingUser = await prisma.user.findFirst({
      where: { id, organizationId: orgId },
    });

    if (!existingUser) {
      return { success: false, error: "Staff member not found" };
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role: role.toUpperCase() },
    });

    await logActivity(
      "Updated staff role",
      `Changed role of ${existingUser.name} (${existingUser.email}) from ${existingUser.role} to ${updated.role}`
    );

    revalidatePath("/staff");
    return { success: true };
  } catch (error: any) {
    console.error("Error updating user role:", error);
    return { success: false, error: error.message || "Failed to update role" };
  }
}

export async function deleteOrganizationUser(id: string) {
  try {
    const manager = await verifyActionPermission("MANAGE_USERS");
    const orgId = manager.organizationId;
    const currentUserId = manager.id;

    if (id === currentUserId) {
      return { success: false, error: "You cannot delete your own account." };
    }

    const existingUser = await prisma.user.findFirst({
      where: { id, organizationId: orgId },
    });

    if (!existingUser) {
      return { success: false, error: "Staff member not found" };
    }

    await prisma.user.delete({
      where: { id },
    });

    await logActivity(
      "Deleted staff account",
      `Deleted user account for ${existingUser.name} (${existingUser.email})`
    );

    revalidatePath("/staff");
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting user:", error);
    return { success: false, error: error.message || "Failed to delete staff account" };
  }
}
