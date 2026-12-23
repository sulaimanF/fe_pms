"use client";

import { Button } from "@/components/ui/button";
import type { UseFormReturn } from "react-hook-form";
import type { ZodError } from "zod";
import type { PeopleFormValues } from "@/validations/peopleSchema";
import type { PeopleAttempt } from "@/types/people";
export { ParameterReadBoundary as PeopleReadBoundary } from "@/components/parameter/ParameterFeedback";

export function applyPeopleErrors(
  form: UseFormReturn<PeopleFormValues>,
  errors: Record<string, string>,
) {
  const names: Record<string, keyof PeopleFormValues> = {
    name: "name",
    nip: "nip",
    position: "position",
    job_title_id: "jobTitleId",
    jobTitleId: "jobTitleId",
    outlet_id: "outletId",
    outletId: "outletId",
    is_active: "status",
    status: "status",
  };
  for (const [key, message] of Object.entries(errors))
    form.setError(names[key.split(".")[0]] ?? "root", {
      type: "server",
      message,
    });
}
export function peopleValidationErrors(error: ZodError) {
  return Object.fromEntries(
    error.issues.map((issue) => [
      String(issue.path[0] ?? "root"),
      issue.message,
    ]),
  );
}
export function PeopleWriteNotice({
  attempt,
  pending,
  onCheck,
}: {
  attempt: PeopleAttempt;
  pending: boolean;
  onCheck: () => void;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-md border p-4">
      <p>{attempt.message}</p>
      <p className="text-sm">
        Pengiriman ulang diblokir. Pemeriksaan menggunakan snapshot percobaan
        sebelumnya dan tidak mengulang penyimpanan.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={onCheck}
      >
        {pending ? "Memeriksa..." : "Periksa hasil"}
      </Button>
    </div>
  );
}
