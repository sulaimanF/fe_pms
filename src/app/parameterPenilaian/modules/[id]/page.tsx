import { AccessGuard } from "@/components/auth/AccessGuard";
import { ModuleDetailPage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <ModuleDetailPage />
    </AccessGuard>
  );
}
