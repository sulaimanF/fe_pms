import { AccessGuard } from "@/components/auth/AccessGuard";
import { TemplateModuleCreatePage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <TemplateModuleCreatePage />
    </AccessGuard>
  );
}
