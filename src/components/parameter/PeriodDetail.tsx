"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useSessionQuery } from "@/hooks/useAuth";
import { useParameterDetail } from "@/hooks/useParameterPenilaian";
import { parameterId, parameterRoot } from "@/lib/parameterPenilaian";
import { ParameterAttributes } from "./ParameterCollection";
import { ParameterReadBoundary } from "./ParameterFeedback";

/** Halaman detail Periode Penilaian: /parameterPenilaian/periods/[id]. */
export default function PeriodDetail() {
  const id = parameterId(useParams().id);
  const session = useSessionQuery();
  const query = useParameterDetail("periods", id);
  const period = query.data?.data;

  if (!Number.isSafeInteger(id) || id <= 0)
    return <p role="alert">ID Periode Penilaian tidak valid.</p>;

  return (
    <ParameterReadBoundary
      data={query.data}
      error={query.error}
      fetching={query.isFetching}
      retry={() => {
        void query.refetch();
      }}
    >
      {period?.id === id && (
        <div key={session.id + ":periods:" + id} className="space-y-4">
          <Button asChild variant="outline">
            <Link href={parameterRoot + "/periods"}>Kembali</Link>
          </Button>
          <h1 className="text-2xl font-bold">
            {period.year} Q{period.quarter}
          </h1>
          <ParameterAttributes row={period} />
          <Button asChild className="bg-blue-600 hover:bg-blue-700">
            <Link href={parameterRoot + "/periods/" + id + "/update"}>
              Edit Periode
            </Link>
          </Button>
        </div>
      )}
    </ParameterReadBoundary>
  );
}
