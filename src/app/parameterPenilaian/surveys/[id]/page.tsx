import { AccessGuard } from "@/components/auth/AccessGuard";
import { SurveyModuleDetailPage } from "@/components/parameter/SurveyModulePages";

export default function Page() {
  return <AccessGuard><SurveyModuleDetailPage /></AccessGuard>;
}
