import axios from "axios";
import {
  captureSession,
  getSessionSnapshot,
  isCurrentSession,
  assertSession,
} from "@/lib/session";
import { store } from "@/store/store";

// Verified against premises-moni-sys/routes/api/v1.php. Each array requires ALL codes.
export const ACCESS = {
  dashboard: [],
  roleList: ["role.viewAny"],
  roleDetail: ["role.view"],
  roleCreate: ["role.create"],
  roleUpdate: ["role.view", "role.update"],
  roleDelete: ["role.delete"],
  roleAssignPermissions: ["role.update"],
  roleAssignMenus: ["role.update"],
  userList: ["user.viewAny"],
  userDetail: ["user.view"],
  userCreate: ["user.create"],
  userAssignRoles: ["user.update"],
  userUpdate: ["user.view", "user.update"],
  userDelete: ["user.delete"],
  userManagePermissions: ["user.managePermission"],
  auditList: ["audit.viewAny"],
  auditDetail: ["audit.view"],
  auditExport: ["audit.export"],
  jobTitleList: ["job-title.viewAny"],
  jobTitleDetail: ["job-title.view"],
  jobTitleCreate: ["job-title.create"],
  jobTitleUpdate: ["job-title.view", "job-title.update"],
  jobTitleDelete: ["job-title.delete"],
  peopleList: ["people.viewAny"],
  peopleDetail: ["people.view"],
  peopleCreate: ["people.create"],
  peopleUpdate: ["people.update"],
  peopleDelete: ["people.delete"],
  // Verified catalog codes. BE Outlet routes still need permission enforcement.
  outletList: ["outlet.viewAny"],
  outletDetail: ["outlet.view"],
  outletCreate: ["outlet.create"],
  outletUpdate: ["outlet.view", "outlet.update"],
  outletDelete: ["outlet.delete"],
  // Verified organization catalog codes; BE apiResource routes do not yet enforce them.
  organizationList: ["org-unit.viewAny"],
  organizationDetail: ["org-unit.view"],
  organizationCreate: ["org-unit.create"],
  organizationUpdate: ["org-unit.view", "org-unit.update"],
  permissionCatalog: ["permission.viewAny"],
  menuCatalog: ["menu.viewAny"],
} as const;

export type PermissionCode = (typeof ACCESS)[keyof typeof ACCESS][number];
export type AccessRequirement = readonly PermissionCode[];

export function hasPermissions(
  granted: readonly string[],
  required: AccessRequirement,
) {
  return required.every((code) => granted.includes(code));
}

export function canAccess(required: AccessRequirement) {
  const context = captureSession();
  const auth = store.getState().auth;
  return (
    getSessionSnapshot().status === "valid" &&
    isCurrentSession(context) &&
    auth.isAuthenticated &&
    !!auth.user &&
    !!auth.token &&
    auth.token === context.token &&
    hasPermissions(auth.permissions, required)
  );
}

export class AccessDeniedError extends Error {
  constructor() {
    super("Anda tidak memiliki izin untuk melakukan tindakan ini.");
    this.name = "AccessDeniedError";
  }
}

export function canManageUserBypass() {
  return (
    canAccess(ACCESS.dashboard) &&
    store.getState().auth.capabilities?.can_manage_user_bypass === true
  );
}

export function assertManageUserBypass(id: number) {
  assertSession(id);
  if (!canManageUserBypass()) throw new AccessDeniedError();
}

export function assertAccess(id: number, required: AccessRequirement) {
  assertSession(id);
  if (!canAccess(required)) throw new AccessDeniedError();
}

export function isForbidden(error: unknown) {
  return (
    error instanceof AccessDeniedError ||
    (axios.isAxiosError(error) && error.response?.status === 403)
  );
}

export function getRoutePermissions(
  pathname: string,
): AccessRequirement | null {
  // Backend menu fields may be null; only known route paths have an A3 policy.
  if (typeof pathname !== "string") return null;
  const path = pathname.replace(/\/+$/, "");
  if (path === "/dashboard") return ACCESS.dashboard;
  if (path === "/auditTrail") return ACCESS.auditList;
  if (path === "/peopleManagement") return ACCESS.peopleList;
  if (path === "/peopleManagement/create") return ACCESS.peopleCreate;
  if (/^\/peopleManagement\/update\/[^/]+$/.test(path))
    return [...ACCESS.peopleDetail, ...ACCESS.peopleUpdate];
  if (/^\/peopleManagement\/[^/]+$/.test(path)) return ACCESS.peopleDetail;
  if (path === "/jobTitle") return ACCESS.jobTitleList;
  if (path === "/jobTitle/create") return ACCESS.jobTitleCreate;
  if (/^\/jobTitle\/update\/[^/]+$/.test(path)) return ACCESS.jobTitleUpdate;
  if (/^\/jobTitle\/[^/]+$/.test(path)) return ACCESS.jobTitleDetail;
  if (path === "/roleManagement") return ACCESS.roleList;
  if (path === "/roleManagement/create") return ACCESS.roleCreate;
  if (/^\/roleManagement\/update\/[^/]+$/.test(path)) return ACCESS.roleUpdate;
  if (path === "/userManagement") return ACCESS.userList;
  if (path === "/userManagement/create") return ACCESS.userCreate;
  if (/^\/userManagement\/update\/[^/]+$/.test(path)) return ACCESS.userUpdate;
  if (path === "/outletManagement") return ACCESS.outletList;
  // The create entry selects an entity; each independent form has its own permission guard.
  if (path === "/outletManagement/create") return ACCESS.dashboard;
  if (/^\/outletManagement\/organization\/update\/[^/]+$/.test(path))
    return ACCESS.organizationUpdate;
  if (/^\/outletManagement\/update\/[^/]+$/.test(path))
    return ACCESS.outletUpdate;
  return null;
}
