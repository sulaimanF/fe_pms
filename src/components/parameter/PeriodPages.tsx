"use client";

import { useParams } from "next/navigation";
import { useSessionQuery } from "@/hooks/useAuth";
import { useParameterDetail } from "@/hooks/useParameterPenilaian";
import { parameterId, parameterRoot } from "@/lib/parameterPenilaian";
import ParameterCollection from "./ParameterCollection";
import { ParameterReadBoundary } from "./ParameterFeedback";
import CreatePeriodForm from "./CreatePeriodForm";
import UpdatePeriodForm from "./UpdatePeriodForm";

/** Halaman daftar Periode Penilaian, tanpa lookup Survey Module atau pemilih konteks periode. */
export function PeriodsPage() {
  const session = useSessionQuery();
  return (
    <ParameterCollection
      key={session.id}
      resource="periods"
      createPath={parameterRoot + "/periods/create"}
    />
  );
}

/** Halaman create Periode Penilaian: /parameterPenilaian/periods/create. */
export function PeriodCreatePage() {
  const session = useSessionQuery();
  return <CreatePeriodForm key={session.id} />;
}

/** Halaman update Periode Penilaian berdasarkan ID URL, dengan draft terpisah per sesi dan periode. */
export function PeriodUpdatePage() {
  const id = parameterId(useParams().id);
  const session = useSessionQuery();
  const query = useParameterDetail("periods", id);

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
      {query.data?.data.id === id && (
        <UpdatePeriodForm
          key={session.id + ":periods:" + id}
          period={query.data.data}
        />
      )}
    </ParameterReadBoundary>
  );
}
