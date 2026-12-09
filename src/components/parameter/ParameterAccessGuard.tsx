"use client";

import { AccessGuard, AccessDenied } from "@/components/auth/AccessGuard";
import { useParameterAccess } from "@/hooks/useParameterAccess";
import { usePathname } from "next/navigation";
import { isSurveyModulePath } from "@/lib/surveyModule";
import { isModuleManagementPath } from "@/lib/moduleManagement";

function RoleBoundary({ children }: { children: React.ReactNode }) {
  const access = useParameterAccess();
  const pathname = usePathname();
  // Module catalogs and Survey Module follow BE auth-only routes; other parameter policies stay intact.
  return isSurveyModulePath(pathname) || isModuleManagementPath(pathname) || access.allowed ? (
    children
  ) : (
    <AccessDenied message="Parameter Penilaian hanya tersedia untuk Super Admin dengan assignment yang valid." />
  );
}
export default function ParameterAccessGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AccessGuard>
      <RoleBoundary>{children}</RoleBoundary>
    </AccessGuard>
  );
}
