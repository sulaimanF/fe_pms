import { AccessGuard } from "@/components/auth/AccessGuard";
import { ModuleCreatePage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <ModuleCreatePage />
    </AccessGuard>
  );
}
