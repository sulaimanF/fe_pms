import { AccessGuard } from "@/components/auth/AccessGuard";
import { ModulesPage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <ModulesPage />
    </AccessGuard>
  );
}
