"use client";

import { usePathname } from "next/navigation";
import { AccessDenied, AccessGuard } from "@/components/auth/AccessGuard";
import { usePeopleAccess } from "@/hooks/usePeople";
import { ACCESS, getRoutePermissions } from "@/lib/authorization";
function PeoplePageAccess({ children }: { children: React.ReactNode }) {
  const required = getRoutePermissions(usePathname()) ?? ACCESS.peopleList;
  const access = usePeopleAccess(required);
  return access.allowed ? (
    children
  ) : (
    <AccessDenied />
  );
}
export default function PeopleAccessGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AccessGuard>
      <PeoplePageAccess>{children}</PeoplePageAccess>
    </AccessGuard>
  );
}
