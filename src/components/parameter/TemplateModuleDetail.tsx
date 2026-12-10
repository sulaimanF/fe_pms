"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useSessionQuery } from "@/hooks/useAuth";
import { useModuleDetail } from "@/hooks/useModuleManagement";
import { moduleRoots } from "@/lib/moduleManagement";
import { parameterId } from "@/lib/parameterPenilaian";
import { ParameterReadBoundary } from "./ParameterFeedback";

export default function TemplateModuleDetail() {
  const id = parameterId(useParams().id);
  const session = useSessionQuery();
  const query = useModuleDetail("templates", id);
  const entity = query.data?.data;

  if (!Number.isSafeInteger(id) || id <= 0)
    return <p role="alert">ID Template Module tidak valid.</p>;

  const fields: [string, string | number | null][] = entity
    ? [
        ["Kode", entity.code],
        ["Nama", entity.name],
        ["Module", entity.module?.name ?? "Module #" + entity.module_id],
        ["Template Default", entity.is_default ? "Ya" : "Tidak"],
        ["Deskripsi", entity.description],
        ["Status", entity.is_active ? "Active" : "Inactive"],
        ["Urutan", entity.sort_order],
        [
          "Konfigurasi",
          entity.configuration === null
            ? null
            : JSON.stringify(entity.configuration, null, 2),
        ],
      ]
    : [];

  return (
    <ParameterReadBoundary
      data={query.data}
      error={query.error}
      fetching={query.isFetching}
      retry={() => {
        void query.refetch();
      }}
    >
      {entity?.id === id && (
        <div key={session.id + ":templates:" + id} className="space-y-6">
          <Button asChild variant="outline">
            <Link href={moduleRoots.templates}>Kembali</Link>
          </Button>
          <h1 className="text-2xl font-bold">{entity.name}</h1>
          <dl className="grid gap-4 rounded-md border p-4 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="font-medium">{label}</dt>
                <dd className="whitespace-pre-wrap break-words">
                  {value === null || value === "" ? "—" : value}
                </dd>
              </div>
            ))}
          </dl>
          <Button asChild className="bg-blue-600 hover:bg-blue-700">
            <Link href={moduleRoots.templates + "/" + entity.id + "/update"}>
              Edit Template Module
            </Link>
          </Button>
        </div>
      )}
    </ParameterReadBoundary>
  );
}
