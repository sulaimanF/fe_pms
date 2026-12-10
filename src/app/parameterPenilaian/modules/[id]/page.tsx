import { AccessGuard } from "@/components/auth/AccessGuard"
import ModuleDetail from "@/components/parameter/ModuleDetail"

export default function Page() {
  return (
    <AccessGuard>
      <ModuleDetail />
    </AccessGuard>
  );
}
