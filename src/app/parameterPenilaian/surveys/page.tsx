import { AccessGuard } from "@/components/auth/AccessGuard";
import { SurveyModulesPage } from "@/components/parameter/SurveyModulePages";

export default function Page() {
  return <AccessGuard><SurveyModulesPage /></AccessGuard>;
}
