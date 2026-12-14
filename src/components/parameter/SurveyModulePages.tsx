"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import DataTables from "@/components/tables/DataTables";
import DataTablesSearch from "@/components/tables/DataTablesSearch";
import DataTablesActions from "@/components/tables/DataTablesActions";
import ConfirmDialogs from "@/components/dialogs/ConfirmDialogs";
import { useDataTable } from "@/hooks/useDataTable";
import { useSessionQuery } from "@/hooks/useAuth";
import {
  useSurveyModule,
  useSurveyModules,
  useDeleteSurveyModule,
} from "@/hooks/useSurveyModules";
import { ACCESS, canAccess } from "@/lib/authorization";
import {
  captureSession,
  isCurrentSession,
  requestInSession,
} from "@/lib/session";
import {
  parameterId,
  parameterLink,
  parameterRoot,
} from "@/lib/parameterPenilaian";
import { surveyModuleMessage, surveyModuleRoot } from "@/lib/surveyModule";
import { useParameterAccess } from "@/hooks/useParameterAccess";
import {
  SurveyModuleUncertainError,
  getSurveyModule,
} from "@/services/surveyModule.services";
import type { SurveyModule } from "@/types/surveyModule";
import {
  ParameterReadBoundary,
  parameterRequestErrors,
} from "./ParameterFeedback";
import CreateSurveyModuleForm from "./CreateSurveyModuleForm";
import UpdateSurveyModuleForm from "./UpdateSurveyModuleForm";

export function SurveyModulesPage() {
  const query = useSurveyModules(),
    router = useRouter(),
    session = useSessionQuery();
  const [target, setTarget] = useState<SurveyModule>();
  const [uncertain, setUncertain] = useState<{ id: number; message: string }>();
  const [checking, setChecking] = useState(false);
  const deletion = useDeleteSurveyModule(target?.id ?? NaN);
  const busy = useRef(false), mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  
  const columns: ColumnDef<SurveyModule>[] = [
    { accessorKey: "code", header: "Kode" },
    { accessorKey: "title", header: "Judul" },
    {
      id: "module",
      accessorFn: (row) => row.module?.name ?? "",
      header: "Module",
      cell: ({ row }) => row.original.module?.name ?? "—",
    },
    {
      id: "template",
      accessorFn: (row) => row.template_module?.name ?? "",
      header: "Template Module",
      cell: ({ row }) => row.original.template_module?.name ?? "—",
    },
    { accessorKey: "form_type", header: "Jenis Form" },
    { accessorKey: "status", header: "Status" },
    { accessorKey: "version", header: "Versi" },
    {
      id: "actions",
      header: "Actions",
      enableHiding: false,
      cell: ({ row }) => (
        <DataTablesActions
          row={row.original}
          variant="inline"
          onView={(survey) => {
            if (canAccess(ACCESS.dashboard))
              router.push(surveyModuleRoot + "/" + survey.id);
          }}
          onEdit={(survey) => {
            if (canAccess(ACCESS.dashboard))
              router.push(surveyModuleRoot + "/" + survey.id + "/update");
          }}
          onDelete={
            !uncertain && !deletion.isPending
              ? (survey) => {
                  if (canAccess(ACCESS.dashboard) && !busy.current)
                    setTarget(survey);
                }
              : undefined
          }
        />
      ),
    },
  ];

  const { table } = useDataTable({ data: query.data?.data ?? [], columns });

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
      const message = surveyModuleMessage(
        result.response.message,
        "Survey Module berhasil dihapus.",
      );
      if (result.synchronizationFailed)
        toast.warning(
          message +
            " Penghapusan terkonfirmasi, tetapi sinkronisasi tampilan gagal. Jangan ulangi Delete.",
        );
      else toast.success(message);
    } catch (error: unknown) {
      if (!mounted.current || !isCurrentSession(context)) return;
      if (error instanceof SurveyModuleUncertainError) {
        setUncertain({ id, message: error.message });
        setTarget(undefined);
      } else if (axios.isAxiosError(error) && error.response?.status === 404) {
        setTarget(undefined);
        toast.info(
          "Survey Module tidak tersedia. Daftar dimuat ulang tanpa mengulang Delete.",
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
      snapshot = uncertain;
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      await requestInSession(context.id, () =>
        getSurveyModule(snapshot.id, controller.signal),
      );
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
              ? "Data tidak ditemukan melalui detail. Respons Delete sebelumnya tetap belum terkonfirmasi; tidak ada penghapusan yang diulang."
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
        <div role="alert" className="mb-4 space-y-2 rounded-md border p-4">
          <p>{uncertain.message}</p>
          <Button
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
        title="Survey Module"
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
                router.push(surveyModuleRoot + "/create");
            }}
          >
            Tambah
          </Button>
        }
      />
      <ConfirmDialogs
        key={session.id}
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !busy.current) setTarget(undefined);
        }}
        title="Hapus Survey Module?"
        description={`Apakah Anda yakin ingin menghapus survey module "${target?.title ?? ""}"?`}
        onConfirm={() => {
          void remove();
        }}
        loading={deletion.isPending}
        closeOnConfirm={false}
      />
    </ParameterReadBoundary>
  );
}

function SurveyModuleReader({
  children,
}: {
  children: (survey: SurveyModule) => React.ReactNode;
}) {
  const id = parameterId(useParams().id),
    session = useSessionQuery(),
    query = useSurveyModule(id);
  if (!Number.isSafeInteger(id) || id <= 0)
    return <p role="alert">ID Survey Module tidak valid.</p>;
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
        <Fragment key={session.id + ":survey:" + id}>
          {children(query.data.data)}
        </Fragment>
      )}
    </ParameterReadBoundary>
  );
}

export function SurveyModuleCreatePage() {
  const session = useSessionQuery();
  return <CreateSurveyModuleForm key={session.id} />;
}

export function SurveyModuleUpdatePage() {
  return (
    <SurveyModuleReader>
      {(survey) => <UpdateSurveyModuleForm survey={survey} />}
    </SurveyModuleReader>
  );
}

export function SurveyModuleDetailPage() {
  const access = useParameterAccess();
  return (
    <SurveyModuleReader>
      {(survey) => {
        const fields: [string, unknown][] = [
          ["Kode", survey.code],
          ["Judul", survey.title],
          ["Module", survey.module?.name ?? "Module #" + survey.module_id],
          [
            "Template Module",
            survey.template_module?.name ??
              "Template Module #" + survey.template_module_id,
          ],
          ["Jenis Form", survey.form_type],
          ["Status", survey.status],
          ["Versi", survey.version],
          ["Urutan", survey.sort_order],
          ["Deskripsi", survey.description],
          ["Tanggal Mulai", survey.start_at],
          ["Tanggal Selesai", survey.end_at],
          ["Dipublikasikan", survey.published_at],
          [
            "Konfigurasi",
            survey.configuration === null
              ? null
              : JSON.stringify(survey.configuration, null, 2),
          ],
        ];
        return (
          <div className="space-y-6">
            <Button asChild variant="outline">
              <Link href={surveyModuleRoot}>Kembali</Link>
            </Button>
            <h1 className="text-2xl font-bold">{survey.title}</h1>
            <dl className="grid gap-4 rounded-md border p-4 sm:grid-cols-2">
              {fields.map(([label, value]) => (
                <div key={label}>
                  <dt className="font-medium">{label}</dt>
                  <dd className="whitespace-pre-wrap break-words">
                    {value === null || value === undefined || value === ""
                      ? "—"
                      : String(value)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="bg-blue-600 hover:bg-blue-700">
                <Link href={surveyModuleRoot + "/" + survey.id + "/update"}>
                  Edit Survey Module
                </Link>
              </Button>
              {access.allowed && (
                <Button asChild variant="outline">
                  <Link href={parameterLink(parameterRoot, survey.id)}>
                    Section Parameter
                  </Link>
                </Button>
              )}
            </div>
          </div>
        );
      }}
    </SurveyModuleReader>
  );
}
