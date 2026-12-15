"use client"

import { useMemo, useRef, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { format, isValid, parse } from "date-fns"
import { id as indonesia } from "date-fns/locale"
import type { ColumnDef } from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import DataTables from "@/components/tables/DataTables"
import DataTablesActions from "@/components/tables/DataTablesActions"
import DataTablesSearch from "@/components/tables/DataTablesSearch"
import ConfirmDialogs from "@/components/dialogs/ConfirmDialogs"
import { useDataTable } from "@/hooks/useDataTable"
import {
  useDeleteParameter,
  useParameterDetail,
  useParameterList,
} from "@/hooks/useParameterPenilaian"
import { useSessionQuery } from "@/hooks/useAuth"
import { canManageParameters } from "@/lib/parameterAuthorization"
import { captureSession, isCurrentSession } from "@/lib/session"
import {
  parameterLabels,
  parameterLink,
  parameterRoot,
  parameterRoute,
  parameterText,
} from "@/lib/parameterPenilaian"
import { ParameterPeriodFilterError, ParameterUncertainError } from "@/services/parameterPenilaian.services"
import {
  ParameterReadBoundary,
  parameterRequestErrors,
} from "./ParameterFeedback"
import type {
  ParameterEntities,
  ParameterFilters,
  ParameterResource,
  ParameterOption,
  SectionConfiguration,
} from "@/types/parameterPenilaian"

type Row = ParameterEntities[ParameterResource];

function parameterDeleteDescription(resource: ParameterResource, row?: Row) {
  if (!row) return undefined;

  let label: string;
  if ("year" in row) {
    label = row.year + " Q" + row.quarter;
  } else if ("assessment_period_id" in row) {
    label = row.assessment_period
      ? row.assessment_period.year + " Q" + row.assessment_period.quarter
      : "Periode #" + row.assessment_period_id;
  } else if ("question_text" in row) {
    label = row.code + " — " + row.question_text;
  } else if ("label" in row) {
    label = row.code ? row.code + " — " + row.label : row.label;
  } else {
    label = row.name;
  }

  const subject = resource === "sections" ? "section" : parameterLabels[resource].toLowerCase();
  return `Apakah Anda yakin ingin menghapus ${subject} "${label}"?`;
}

const columnsByResource: Record<
  ParameterResource,
  readonly [string, string][]
> = {
  sections: [
    ["code", "Kode"],
    ["name", "Nama"],
    ["questions_count", "Pertanyaan"],
    ["sort_order", "Urutan"],
    ["is_active", "Aktif"],
  ],
  configurations: [
    ["assessment_period_id", "Periode ID"],
    ["weight", "Bobot (%)"],
    ["target_score", "Target"],
    ["minimum_score", "Minimum"],
    ["maximum_score", "Maksimum"],
    ["is_active", "Aktif"],
  ],
  periods: [
    ["year", "Tahun"],
    ["quarter", "Quarter"],
    ["start_date", "Mulai"],
    ["end_date", "Akhir"],
    ["status", "Status"],
  ],
  questions: [
    ["code", "Kode"],
    ["question_text", "Pertanyaan"],
    ["type", "Jenis"],
    ["weight", "Bobot"],
    ["sort_order", "Urutan"],
    ["is_active", "Aktif"],
  ],
  options: [
    ["code", "Kode"],
    ["label", "Label"],
    ["value", "Value"],
    ["score", "Skor"],
    ["sort_order", "Urutan"],
    ["is_active", "Aktif"],
  ],
  methods: [
    ["code", "Kode"],
    ["name", "Nama"],
    ["method_type", "Metode"],
    ["is_default", "Default"],
    ["is_active", "Aktif"],
  ],
  ranges: [
    ["code", "Kode"],
    ["label", "Label"],
    ["min_score", "Minimum"],
    ["max_score", "Maksimum"],
    ["color", "Warna"],
    ["sort_order", "Urutan"],
  ],
};

const hiddenDetailFields = new Set([
  "id",
  "created_at",
  "update_at",
  "updated_at",
  "created_by",
  "updated_by",
  "deleted_at",
  "questions",
  "configurations",
  "options",
  "ranges",
]);

const detailLabels: Record<string, string> = {
  code: "Kode",
  name: "Nama",
  description: "Deskripsi",
  year: "Tahun",
  quarter: "Triwulan",
  start_date: "Tanggal Mulai",
  end_date: "Tanggal Selesai",
  status: "Status",
  sort_order: "Urutan",
  is_active: "Status Aktif",
  survey_module_id: "ID Survey Module",
  survey_module: "Survey Module",
  parameter_section_id: "ID Section Parameter",
  parameter_section: "Section Parameter",
  assessment_period_id: "ID Periode Penilaian",
  assessment_period: "Periode Penilaian",
  question_id: "ID Pertanyaan",
  scoring_method_id: "ID Metode Scoring",
  questions_count: "Jumlah Pertanyaan",
  options_count: "Jumlah Opsi",
  ranges_count: "Jumlah Rentang Scoring",
  weight: "Bobot",
  target_score: "Target Skor",
  minimum_score: "Skor Minimum",
  maximum_score: "Skor Maksimum",
  min_score: "Skor Minimum",
  max_score: "Skor Maksimum",
  type: "Jenis",
  question_text: "Pertanyaan",
  help_text: "Teks Bantuan",
  placeholder: "Placeholder",
  default_value: "Nilai Awal",
  error_message: "Pesan Kesalahan",
  settings: "Pengaturan",
  validation_rules: "Aturan Validasi",
  visible_if: "Kondisi Tampil",
  required_if: "Kondisi Wajib",
  is_required: "Wajib Diisi",
  is_dynamic: "Dinamis",
  label: "Label",
  value: "Nilai",
  score: "Skor",
  method_type: "Metode Scoring",
  formula: "Formula",
  configuration: "Konfigurasi",
  is_default: "Metode Default",
  color: "Warna",
};

function detailFields(row: Row) {
  return Object.entries(row).filter(
    ([key]) => !hiddenDetailFields.has(key),
  );
}

export function ParameterAttributes({
  row,
  hiddenFields = [],
  labels = {},
  displayValues = {},
}: {
  row: Row;
  hiddenFields?: readonly string[];
  labels?: Readonly<Record<string, string>>;
  displayValues?: Readonly<Record<string, unknown>>;
}) {
  return (
    <dl className="grid gap-3 rounded-md border p-4 sm:grid-cols-2">
      {detailFields(row).filter(([key]) => !hiddenFields.includes(key)).map(([key, value]) => (
        <div key={key}>
          <dt className="font-medium">
            {labels[key] ?? detailLabels[key] ?? key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
          </dt>
          <dd className="break-words whitespace-pre-wrap">
            {parameterText(Object.hasOwn(displayValues, key) ? displayValues[key] : value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function configurationPeriodDate(value?: string) {
  if (!value) return "Data tidak tersedia";
  const date = parse(value.slice(0, 10), "yyyy-MM-dd", new Date(2000, 0, 1));
  return isValid(date)
    ? format(date, "d MMMM yyyy", { locale: indonesia })
    : "Data tidak tersedia";
}

function ConfigurationDetails({ configuration }: { configuration: SectionConfiguration }) {
  const section = configuration.parameter_section;
  const period = configuration.assessment_period;
  const periodStatus = { draft: "Draft", active: "Aktif", closed: "Ditutup" };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-md border p-4">
          <h3 className="mb-3 font-semibold">Section Parameter</h3>
          {section ? (
            <dl className="space-y-3">
              <div>
                <dt className="font-medium">Nama Section</dt>
                <dd className="break-words">{section.name || "—"}</dd>
              </div>
              <div>
                <dt className="font-medium">Kode Section</dt>
                <dd className="break-words">{section.code || "—"}</dd>
              </div>
            </dl>
          ) : <p className="text-muted-foreground">Data tidak tersedia</p>}
        </section>
        <section className="rounded-md border p-4">
          <h3 className="mb-3 font-semibold">Periode Penilaian</h3>
          {period ? (
            <dl className="space-y-3">
              <div>
                <dt className="font-medium">Periode</dt>
                <dd>{period.year} Q{period.quarter}</dd>
              </div>
              <div>
                <dt className="font-medium">Tanggal Mulai</dt>
                <dd>{configurationPeriodDate(period.start_date)}</dd>
              </div>
              <div>
                <dt className="font-medium">Tanggal Selesai</dt>
                <dd>{configurationPeriodDate(period.end_date)}</dd>
              </div>
              <div>
                <dt className="font-medium">Status Periode</dt>
                <dd>{periodStatus[period.status] ?? period.status}</dd>
              </div>
            </dl>
          ) : <p className="text-muted-foreground">Data tidak tersedia</p>}
        </section>
      </div>
      <ParameterAttributes
        row={configuration}
        hiddenFields={["parameter_section_id", "assessment_period_id", "parameter_section", "assessment_period"]}
        labels={{ weight: "Bobot Section (%)", is_active: "Status Aktif Konfigurasi" }}
        displayValues={{ is_active: configuration.is_active ? "Aktif" : "Tidak Aktif" }}
      />
    </div>
  );
}

function OptionDetails({ option }: { option: ParameterOption }) {
  const question = useParameterDetail("questions", option.question_id);
  return (
    <ParameterReadBoundary
      data={question.data}
      error={question.error}
      fetching={question.isFetching}
      retry={() => {
        void question.refetch();
      }}
    >
      {question.data?.data.id === option.question_id && (
        <ParameterAttributes
          row={option}
          labels={{ question_id: "Kode Pertanyaan" }}
          displayValues={{ question_id: question.data.data.code }}
        />
      )}
    </ParameterReadBoundary>
  );
}

function Details({
  resource,
  id,
  onClose,
}: {
  resource: ParameterResource;
  id: number;
  onClose: () => void;
}) {
  const query = useParameterDetail(resource, id);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className={"max-h-[85vh] overflow-y-auto" + (resource === "configurations" ? " sm:max-w-3xl" : "")}>
        <DialogHeader>
          <DialogTitle>{parameterLabels[resource]}</DialogTitle>
        </DialogHeader>
        <ParameterReadBoundary
          data={query.data}
          error={query.error}
          fetching={query.isFetching}
          retry={() => {
            void query.refetch();
          }}
        >
          {query.data && (
            resource === "configurations" && "assessment_period_id" in query.data.data
              ? <ConfigurationDetails configuration={query.data.data} />
              : resource === "options" && "question_id" in query.data.data
                ? <OptionDetails option={query.data.data} />
                : <ParameterAttributes row={query.data.data} />
          )}
        </ParameterReadBoundary>
      </DialogContent>
    </Dialog>
  );
}

export default function ParameterCollection({
  resource,
  filters = {},
  surveyId,
  periodId,
  createPath,
  description,
}: {
  resource: ParameterResource;
  filters?: ParameterFilters;
  surveyId?: number;
  periodId?: number;
  createPath?: string;
  description?: string;
}) {
  const query = useParameterList(resource, filters),
    mutation = useDeleteParameter(resource),
    session = useSessionQuery(),
    router = useRouter();
  const [detail, setDetail] = useState<number>(),
    [target, setTarget] = useState<Row>();
  const [uncertain, setUncertain] = useState<string>(),
    [checking, setChecking] = useState(false);
  const running = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const fields = columnsByResource[resource];
  const columns: ColumnDef<Row>[] = fields.map(([key, label]) => ({
    id: key,
    header: label,
    accessorFn: (row) => {
      if (
        key === "assessment_period_id" &&
        "assessment_period" in row &&
        row.assessment_period
      )
        return (
          row.assessment_period.year +
          " Q" +
          row.assessment_period.quarter +
          " (" +
          row.assessment_period.status +
          ")"
        );
      return parameterText((row as unknown as Record<string, unknown>)[key]);
    },
  }));
  const path = (id: number) =>
    parameterLink(
      parameterRoot + "/" + parameterRoute[resource] + "/" + id,
      surveyId,
      periodId,
    );
  const view = (row: Row) => {
    if (!canManageParameters()) return;
    if (["sections", "questions", "periods", "methods"].includes(resource))
      router.push(path(row.id));
    else setDetail(row.id);
  };
  columns.push({
    id: "actions",
    header: "Actions",
    enableHiding: false,
    cell: ({ row }) => (
      <DataTablesActions
        variant="inline"
        row={row.original}
        onView={resource === "ranges" ? undefined : view}
        onEdit={(item) => {
          if (canManageParameters() && !running.current)
            router.push(
              parameterLink(
                parameterRoot +
                  "/" +
                  parameterRoute[resource] +
                  "/" +
                  item.id +
                  "/update",
                surveyId,
                periodId,
              ),
            );
        }}
        onDelete={
          !uncertain && !mutation.isPending
            ? (item) => {
                if (canManageParameters() && !running.current) setTarget(item);
              }
            : undefined
        }
      />
    ),
  });
  const { table } = useDataTable({ data: rows, columns });
  const remove = async () => {
    if (!target || running.current || uncertain || !canManageParameters())
      return;
    const context = captureSession(),
      id = target.id;
    running.current = true;
    try {
      const result = await mutation.mutateAsync(id);
      if (
        !mounted.current ||
        !isCurrentSession(context) ||
        !canManageParameters()
      )
        return;
      setTarget(undefined);
      setDetail(undefined);
      const message =
        typeof result.response.message === "string" &&
        result.response.message.trim()
          ? result.response.message.trim().slice(0, 500)
          : "Data dihapus.";
      if (result.synchronizationFailed)
        toast.warning(
          message +
            " Penghapusan terkonfirmasi, tetapi sinkronisasi tampilan gagal.",
        );
      else toast.success(message);
    } catch (error: unknown) {
      if (!mounted.current || !isCurrentSession(context)) return;
      if (error instanceof ParameterUncertainError) {
        setUncertain(error.message);
        setTarget(undefined);
      } else toast.error(parameterRequestErrors(error).root);
    } finally {
      running.current = false;
    }
  };
  const retryRead = async () => {
    if (checking || running.current) return;
    const context = captureSession();
    running.current = true;
    setChecking(true);
    try {
      await query.refetch({ throwOnError: true });
      if (mounted.current && isCurrentSession(context))
        setUncertain(
          "Daftar terkini berhasil dibaca; respons DELETE sebelumnya tetap belum terkonfirmasi. Periksa dengan administrator sebelum mengulang.",
        );
    } catch {
      if (mounted.current && isCurrentSession(context))
        setUncertain("Pemeriksaan gagal. Ini bukan bukti penghapusan gagal.");
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  if (query.error instanceof ParameterPeriodFilterError) {
    return (
      <div role="alert" className="space-y-2 rounded-md border p-4">
        <p>{query.error.message}</p>
        <Button type="button" variant="outline" disabled={query.isFetching} onClick={() => { void query.refetch(); }}>
          Coba lagi
        </Button>
      </div>
    );
  }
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
        <div role="alert" className="space-y-2 rounded-md border p-3">
          <p>{uncertain}</p>
          <Button
            variant="outline"
            disabled={checking}
            onClick={() => {
              void retryRead();
            }}
          >
            Periksa daftar
          </Button>
          <p className="text-sm">
            Delete diblokir selama halaman ini terbuka. Tidak ada penghapusan
            yang diulang otomatis.
          </p>
        </div>
      )}
      <DataTables
        table={table}
        title={parameterLabels[resource]}
        description={description}
        toolbar={
          <DataTablesSearch
            value={table.getState().globalFilter ?? ""}
            onChange={table.setGlobalFilter}
          />
        }
        actions={
          createPath ? (
            <Button
              className="bg-blue-600 hover:bg-blue-700"
              onClick={() => {
                if (canManageParameters())
                  router.push(parameterLink(createPath, surveyId, periodId));
              }}
            >
              Tambah
            </Button>
          ) : undefined
        }
      />
      <ConfirmDialogs
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !running.current) setTarget(undefined);
        }}
        title={"Hapus " + parameterLabels[resource] + "?"}
        description={parameterDeleteDescription(resource, target)}
        onConfirm={() => {
          void remove();
        }}
        closeOnConfirm={false}
        loading={mutation.isPending}
        confirmText="Hapus"
        cancelText="Tidak"
        loadingText="Menghapus..."
      />
      {detail && (
        <Details
          key={session.id + ":" + resource + ":" + detail}
          resource={resource}
          id={detail}
          onClose={() => setDetail(undefined)}
        />
      )}
    </ParameterReadBoundary>
  );
}
