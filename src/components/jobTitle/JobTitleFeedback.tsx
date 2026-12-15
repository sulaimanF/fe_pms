"use client";

import { Button } from "@/components/ui/button";
import type { JobTitleAttempt } from "@/types/jobTitle";
export { ParameterReadBoundary as JobTitleReadBoundary } from "@/components/parameter/ParameterFeedback";

export function JobTitleWriteNotice({ attempt, pending, onCheck }: {
  attempt: JobTitleAttempt;
  pending: boolean;
  onCheck: () => void;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-md border p-4">
      <p>{attempt.message}</p>
      <p className="text-sm">Pengiriman ulang diblokir untuk mencegah operasi ganda. Pemeriksaan memakai snapshot percobaan, bukan isian terbaru. Tidak ada penyimpanan yang diulang otomatis.</p>
      <Button type="button" variant="outline" disabled={pending} onClick={onCheck}>
        {pending ? "Memeriksa..." : "Periksa hasil"}
      </Button>
    </div>
  );
}
