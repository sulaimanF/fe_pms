import { AccessGuard } from "@/components/auth/AccessGuard";
import { ModuleUpdatePage } from "@/components/parameter/ModulePages";

export default function Page() {
  return (
    <AccessGuard>
      <ModuleUpdatePage />
    </AccessGuard>
  );
}
