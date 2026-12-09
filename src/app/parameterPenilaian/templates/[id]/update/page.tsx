import { AccessGuard } from "@/components/auth/AccessGuard";
import { TemplateModuleUpdatePage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <TemplateModuleUpdatePage />
    </AccessGuard>
  );
}
