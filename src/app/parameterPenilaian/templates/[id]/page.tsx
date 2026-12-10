import { AccessGuard } from "@/components/auth/AccessGuard";
import TemplateModuleDetail from "@/components/parameter/TemplateModuleDetail";

export default function Page() {
  return (
    <AccessGuard>
      <TemplateModuleDetail />
    </AccessGuard>
  );
}
