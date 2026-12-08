import { AccessGuard } from "@/components/auth/AccessGuard";
import { SurveyModuleCreatePage } from "@/components/parameter/SurveyModulePages";

export default function Page() {
  return <AccessGuard><SurveyModuleCreatePage /></AccessGuard>;
}
