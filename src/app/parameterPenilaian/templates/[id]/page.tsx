import { AccessGuard } from "@/components/auth/AccessGuard";
import { TemplateModuleDetailPage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <TemplateModuleDetailPage />
    </AccessGuard>
  );
}
