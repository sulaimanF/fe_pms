import { AccessGuard } from "@/components/auth/AccessGuard";
import { SurveyModuleUpdatePage } from "@/components/parameter/SurveyModulePages";

export default function Page() {
  return <AccessGuard><SurveyModuleUpdatePage /></AccessGuard>;
}
