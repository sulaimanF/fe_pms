"use client";

import { Fragment } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  usePeopleAccess,
  usePeopleDetail,
  usePeopleKanwil,
} from "@/hooks/usePeople";
import { useSessionQuery } from "@/hooks/useAuth";
import { ACCESS } from "@/lib/authorization";
import { isValidEntityId } from "@/lib/managementApi";
import { peopleReadRejected, peopleRegion, peopleRoot } from "@/lib/people";
import type { People } from "@/types/people";
import UpdatePeopleForm from "./UpdatePeopleForm";
import { PeopleReadBoundary } from "./PeopleFeedback";

export default function PeopleRecordPage({
  children,
}: {
  children?: (person: People) => ReactNode;
}) {
  const params = useParams(),
    session = useSessionQuery();
  const id =
    typeof params.id === "string" && /^[1-9]\d*$/.test(params.id)
      ? Number(params.id)
      : NaN;
  const query = usePeopleDetail(id);
  if (!isValidEntityId(id)) return <p role="alert">People ID tidak valid.</p>;
  return (
    <PeopleReadBoundary
      data={query.data}
      error={query.error}
      fetching={query.isFetching}
      retry={() => {
        void query.refetch();
      }}
    >
      {query.data?.data.id === id && (
        <Fragment key={session.id + ":" + id}>
          {children ? (
            children(query.data.data)
          ) : (
            <UpdatePeopleForm person={query.data.data} />
          )}
        </Fragment>
      )}
    </PeopleReadBoundary>
  );
}
export function PeopleDetailPage() {
  const access = usePeopleAccess(ACCESS.peopleDetail),
    kanwil = usePeopleKanwil(access.allowed);
  const regions = !peopleReadRejected(kanwil.error)
    ? (kanwil.data?.data ?? [])
    : [];
  return (
    <PeopleRecordPage>
      {(person) => (
        <div className="space-y-6">
          <Button asChild variant="outline">
            <Link href={peopleRoot}>Kembali</Link>
          </Button>
          <h1 className="text-2xl font-semibold">Detail People</h1>
          <dl className="grid gap-6 rounded-lg border p-6 md:grid-cols-2">
            {[
              ["Nama", person.name],
              ["NIP", person.nip],
              ["Jabatan", person.position],
              ["Job Title", person.job_title?.job_title],
              ["Lokasi Outlet", person.outlet?.name],
              ["Kode Outlet", person.outlet?.code],
              ["Organisasi Outlet", person.outlet?.organization_unit?.name],
              ["Kanwil", peopleRegion(person, regions)],
              ["Source", person.source === "ad" ? "AD" : "Manual"],
              ["Status", person.is_active ? "Active" : "Inactive"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="break-words">{value ?? "—"}</dd>
              </div>
            ))}
          </dl>
          {access.can(ACCESS.peopleUpdate) && (
            <Button asChild className="bg-blue-600 hover:bg-blue-700">
              <Link href={peopleRoot + "/update/" + person.id}>
                Edit People
              </Link>
            </Button>
          )}
        </div>
      )}
    </PeopleRecordPage>
  );
}
