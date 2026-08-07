import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export type Role =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "STORE_MANAGER"
  | "INVENTORY_MANAGER"
  | "ACCOUNTANT"
  | "CASHIER";

export type Permission =
  | "MANAGE_INVENTORY"
  | "APPROVE_TRANSFERS"
  | "PROCESS_REFUNDS"
  | "MANAGE_USERS"
  | "VIEW_FINANCIALS"
  | "CONFIGURE_SETTINGS";

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "MANAGE_INVENTORY",
    "APPROVE_TRANSFERS",
    "PROCESS_REFUNDS",
    "MANAGE_USERS",
    "VIEW_FINANCIALS",
    "CONFIGURE_SETTINGS",
  ],
  ADMIN: [
    "MANAGE_INVENTORY",
    "APPROVE_TRANSFERS",
    "PROCESS_REFUNDS",
    "MANAGE_USERS",
    "VIEW_FINANCIALS",
    "CONFIGURE_SETTINGS",
  ],
  STORE_MANAGER: [
    "MANAGE_INVENTORY",
    "APPROVE_TRANSFERS",
    "PROCESS_REFUNDS",
    "MANAGE_USERS",
    "VIEW_FINANCIALS",
    "CONFIGURE_SETTINGS",
  ],
  INVENTORY_MANAGER: ["MANAGE_INVENTORY", "APPROVE_TRANSFERS"],
  ACCOUNTANT: ["VIEW_FINANCIALS"],
  CASHIER: [],
};

/**
 * Checks if a role has a specific permission.
 */
export function hasPermission(role: string, permission: Permission): boolean {
  const normalizedRole = role.toUpperCase().replace(" ", "_") as Role;
  return ROLE_PERMISSIONS[normalizedRole]?.includes(permission) ?? false;
}

/**
 * Verifies that the current session user is authorized for a permission.
 * Throws an Error if unauthorized.
 */
export async function verifyActionPermission(permission: Permission) {
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.organizationId || !session?.user?.role || !session?.user?.id) {
    throw new Error("Authentication required");
  }

  const role = session.user.role;
  if (!hasPermission(role, permission)) {
    throw new Error(`Unauthorized: Role '${role}' does not have permission '${permission}'`);
  }

  return session.user;
}
