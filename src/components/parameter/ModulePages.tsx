"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import DataTables from "@/components/tables/DataTables";
import DataTablesActions from "@/components/tables/DataTablesActions";
import DataTablesSearch from "@/components/tables/DataTablesSearch";
import ConfirmDialogs from "@/components/dialogs/ConfirmDialogs";
import { useDataTable } from "@/hooks/useDataTable";
import { useSessionQuery } from "@/hooks/useAuth";
import {
  useModuleList,
  useModuleDetail,
  useDeleteModuleEntity,
} from "@/hooks/useModuleManagement";
import { ACCESS, assertAccess, canAccess } from "@/lib/authorization";
import {
  captureSession,
  isCurrentSession,
  requestInSession,
} from "@/lib/session";
import { parameterId } from "@/lib/parameterPenilaian";
import {
  moduleLabels,
  moduleMessage,
  moduleRoots,
} from "@/lib/moduleManagement";
import {
  getModuleDetail,
  ModuleWriteUncertainError,
} from "@/services/moduleManagement.services";
import type { ModuleEntities, ModuleResource } from "@/types/moduleManagement";
import {
  ParameterReadBoundary,
  parameterRequestErrors,
} from "./ParameterFeedback";
import CreateModuleForm from "./CreateModuleForm";
import UpdateModuleForm from "./UpdateModuleForm";
import CreateTemplateModuleForm from "./CreateTemplateModuleForm";
import UpdateTemplateModuleForm from "./UpdateTemplateModuleForm";

type Row = ModuleEntities[ModuleResource];

function ModuleListContent({ resource }: { resource: ModuleResource }) {
  const query = useModuleList(resource),
    router = useRouter();
  const [target, setTarget] = useState<Row>();
  const [uncertain, setUncertain] = useState<{ id: number; message: string }>();
  const [checking, setChecking] = useState(false);
  const deletion = useDeleteModuleEntity(resource, target?.id ?? NaN);
  const busy = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const columns: ColumnDef<Row>[] = [
    { accessorKey: "code", header: "Kode" },
    { accessorKey: "name", header: "Nama" },
    ...(resource === "templates"
      ? [
          {
            id: "module",
            header: "Module",
            accessorFn: (row: Row) =>
              "module" in row ? (row.module?.name ?? "") : "",
            cell: ({ row }: { row: { original: Row } }) =>
              "module_id" in row.original
                ? (row.original.module?.name ??
                  "Module #" + row.original.module_id)
                : "—",
          },
        ]
      : [
          {
            id: "slug",
            header: "Slug",
            accessorFn: (row: Row) => ("slug" in row ? row.slug : ""),
          },
        ]),
    ...(resource === "templates"
      ? [
          {
            id: "is_default",
            header: "Default",
            accessorFn: (row: Row) =>
              "is_default" in row && row.is_default ? "Ya" : "Tidak",
          },
        ]
      : []),
    {
      id: "is_active",
      header: "Status",
      accessorFn: (row) => (row.is_active ? "Active" : "Inactive"),
    },
    { accessorKey: "sort_order", header: "Urutan" },
    {
      id: "actions",
      header: "Actions",
      enableHiding: false,
      cell: ({ row }) => (
        <DataTablesActions
          row={row.original}
          variant="inline"
          onView={(entity) => {
            if (canAccess(ACCESS.dashboard))
              router.push(moduleRoots[resource] + "/" + entity.id);
          }}
          onEdit={(entity) => {
            if (canAccess(ACCESS.dashboard))
              router.push(moduleRoots[resource] + "/" + entity.id + "/update");
          }}
          onDelete={
            !uncertain && !deletion.isPending && !checking
              ? (entity) => {
                  if (canAccess(ACCESS.dashboard) && !busy.current)
                    setTarget(entity);
                }
              : undefined
          }
        />
      ),
    },
  ];
  const { table } = useDataTable<Row>({
    data: query.data?.data ?? [],
    columns,
  });
  const remove = async () => {
    if (!target || busy.current || uncertain || !canAccess(ACCESS.dashboard))
      return;
    busy.current = true;
    const context = captureSession(),
      id = target.id;
    try {
      const result = await deletion.mutateAsync(undefined);
      if (!mounted.current || !isCurrentSession(context)) return;
      setTarget(undefined);
      const message = moduleMessage(
        result.response.message,
        moduleLabels[resource] + " berhasil dihapus.",
      );
      if (result.synchronizationFailed)
        toast.warning(
          message +
            " Penghapusan terkonfirmasi, tetapi sinkronisasi tampilan gagal. Jangan ulangi Delete.",
        );
      else toast.success(message);
    } catch (error: unknown) {
      if (!mounted.current || !isCurrentSession(context)) return;
      if (error instanceof ModuleWriteUncertainError) {
        setUncertain({ id, message: error.message });
        setTarget(undefined);
      } else if (axios.isAxiosError(error) && error.response?.status === 404) {
        setTarget(undefined);
        toast.info(
          "Data tidak tersedia. Daftar dimuat ulang tanpa mengulang Delete.",
        );
        void query.refetch();
      } else toast.error(parameterRequestErrors(error).root);
    } finally {
      busy.current = false;
    }
  };
  const check = async () => {
    if (!uncertain || busy.current || !canAccess(ACCESS.dashboard)) return;
    busy.current = true;
    setChecking(true);
    const context = captureSession(),
      snapshot = uncertain,
      controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      await requestInSession(context.id, () => {
        assertAccess(context.id, ACCESS.dashboard);
        return getModuleDetail(resource, snapshot.id, controller.signal);
      });
      if (mounted.current && isCurrentSession(context))
        setUncertain({
          ...snapshot,
          message:
            "Data masih ditemukan. Hasil Delete sebelumnya belum pasti; tidak ada penghapusan yang diulang.",
        });
    } catch (error: unknown) {
      if (mounted.current && isCurrentSession(context))
        setUncertain({
          ...snapshot,
          message:
            axios.isAxiosError(error) && error.response?.status === 404
              ? "Data tidak ditemukan melalui detail. Respons Delete sebelumnya belum terkonfirmasi; tidak ada penghapusan yang diulang."
              : "Pemeriksaan gagal atau ditolak. Ini bukan bukti Delete gagal.",
        });
    } finally {
      clearTimeout(timeout);
      busy.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  return (
    <ParameterReadBoundary
      data={query.data}
      error={query.error}
      fetching={query.isFetching}
      retry={() => {
        void query.refetch();
      }}
    >
      {uncertain && (
        <div role="alert" className="space-y-2 rounded-md border p-4">
          <p>{uncertain.message}</p>
          <Button
            type="button"
            variant="outline"
            disabled={checking}
            onClick={() => {
              void check();
            }}
          >
            Periksa hasil
          </Button>
        </div>
      )}
      <DataTables
        table={table}
        title={moduleLabels[resource]}
        toolbar={
          <DataTablesSearch
            value={table.getState().globalFilter ?? ""}
            onChange={table.setGlobalFilter}
          />
        }
        actions={
          <Button
            className="bg-blue-600 hover:bg-blue-700"
            onClick={() => {
              if (canAccess(ACCESS.dashboard))
                router.push(moduleRoots[resource] + "/create");
            }}
          >
            Tambah
          </Button>
        }
      />
      <ConfirmDialogs
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !busy.current) setTarget(undefined);
        }}
        title={"Hapus " + moduleLabels[resource] + "?"}
        description={target?.name}
        onConfirm={() => {
          void remove();
        }}
        loading={deletion.isPending}
        closeOnConfirm={false}
      />
    </ParameterReadBoundary>
  );
}
export function ModulesPage() {
  const session = useSessionQuery();
  return <ModuleListContent key={session.id} resource="modules" />;
}
export function TemplateModulesPage() {
  const session = useSessionQuery();
  return <ModuleListContent key={session.id} resource="templates" />;
}

function ModuleReader<R extends ModuleResource>({
  resource,
  children,
}: {
  resource: R;
  children: (entity: ModuleEntities[R]) => React.ReactNode;
}) {
  const id = parameterId(useParams().id),
    session = useSessionQuery(),
    query = useModuleDetail(resource, id);
  if (!Number.isSafeInteger(id) || id <= 0)
    return <p role="alert">ID {moduleLabels[resource]} tidak valid.</p>;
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
        <Fragment key={session.id + ":" + resource + ":" + id}>
          {children(query.data.data)}
        </Fragment>
      )}
    </ParameterReadBoundary>
  );
}
export function ModuleCreatePage() {
  const session = useSessionQuery();
  return <CreateModuleForm key={session.id} />;
}
export function TemplateModuleCreatePage() {
  const session = useSessionQuery();
  return <CreateTemplateModuleForm key={session.id} />;
}
export function ModuleUpdatePage() {
  return (
    <ModuleReader resource="modules">
      {(entity) => <UpdateModuleForm entity={entity} />}
    </ModuleReader>
  );
}
export function TemplateModuleUpdatePage() {
  return (
    <ModuleReader resource="templates">
      {(entity) => <UpdateTemplateModuleForm entity={entity} />}
    </ModuleReader>
  );
}

function ModuleDetail({ resource }: { resource: ModuleResource }) {
  return (
    <ModuleReader resource={resource}>
      {(entity) => {
        const fields: [string, string | number | null][] = [
          ["Kode", entity.code],
          ["Nama", entity.name],
          ...("slug" in entity
            ? [["Slug", entity.slug] as [string, string]]
            : []),
          ...("module_id" in entity
            ? [
                [
                  "Module",
                  entity.module?.name ?? "Module #" + entity.module_id,
                ] as [string, string],
                ["Template Default", entity.is_default ? "Ya" : "Tidak"] as [
                  string,
                  string,
                ],
              ]
            : []),
          ["Deskripsi", entity.description],
          ["Status", entity.is_active ? "Active" : "Inactive"],
          ["Urutan", entity.sort_order],
          [
            "Konfigurasi",
            entity.configuration === null
              ? null
              : JSON.stringify(entity.configuration, null, 2),
          ],
        ];
        return (
          <div className="space-y-6">
            <Button asChild variant="outline">
              <Link href={moduleRoots[resource]}>Kembali</Link>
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
              <Link href={moduleRoots[resource] + "/" + entity.id + "/update"}>
                Edit {moduleLabels[resource]}
              </Link>
            </Button>
          </div>
        );
      }}
    </ModuleReader>
  );
}
export function ModuleDetailPage() {
  return <ModuleDetail resource="modules" />;
}
export function TemplateModuleDetailPage() {
  return <ModuleDetail resource="templates" />;
}
