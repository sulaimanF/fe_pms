import { AccessGuard } from "@/components/auth/AccessGuard";
import { TemplateModulesPage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <TemplateModulesPage />
    </AccessGuard>
  );
}
