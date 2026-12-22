"use client";

import { usePathname } from "next/navigation";
import { AccessDenied, AccessGuard } from "@/components/auth/AccessGuard";
import { usePeopleAccess } from "@/hooks/usePeople";
function PeoplePageAccess({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const action = path === "/peopleManagement/create" ? "create"
    : path.startsWith("/peopleManagement/update/") ? "update"
      : path === "/peopleManagement" ? "list" : "view";
  const access = usePeopleAccess(action);
  return access.allowed && (action !== "update" || access.can("view"))
    ? children : <AccessDenied />;
}
export default function PeopleAccessGuard({ children }: { children: React.ReactNode }) {
  return <AccessGuard><PeoplePageAccess>{children}</PeoplePageAccess></AccessGuard>;
}
