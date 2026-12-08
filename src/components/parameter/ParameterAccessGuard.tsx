"use client";

import { AccessGuard, AccessDenied } from "@/components/auth/AccessGuard";
import { useParameterAccess } from "@/hooks/useParameterAccess";
import { usePathname } from "next/navigation";
import { isSurveyModulePath } from "@/lib/surveyModule";

function RoleBoundary({ children }: { children: React.ReactNode }) {
  const access = useParameterAccess();
  const pathname = usePathname();
  // Survey Module CRUD follows its BE auth-only routes; existing parameter policies stay intact.
  return isSurveyModulePath(pathname) || access.allowed ? (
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
