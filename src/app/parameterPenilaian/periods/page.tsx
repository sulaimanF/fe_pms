import ParameterAccessGuard from "@/components/parameter/ParameterAccessGuard";
import { PeriodsPage } from "@/components/parameter/PeriodPages";

export default function Page() {
  return (
    <ParameterAccessGuard>
      <PeriodsPage />
    </ParameterAccessGuard>
  );
}
