import ParameterAccessGuard from "@/components/parameter/ParameterAccessGuard";
import PeriodDetail from "@/components/parameter/PeriodDetail";

export default function Page() {
  return (
    <ParameterAccessGuard>
      <PeriodDetail />
    </ParameterAccessGuard>
  );
}
