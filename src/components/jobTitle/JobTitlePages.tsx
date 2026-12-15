"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Plus, Power } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import DataTables from "@/components/tables/DataTables";
import DataTablesSearch from "@/components/tables/DataTablesSearch";
import DataTablesActions from "@/components/tables/DataTablesActions";
import ConfirmDialogs from "@/components/dialogs/ConfirmDialogs";
import { useDataTable } from "@/hooks/useDataTable";
import { useSessionQuery } from "@/hooks/useAuth";
import { useAuthorization } from "@/hooks/useAuthorization";
import { useDeactivateJobTitle, useJobTitle, useJobTitles } from "@/hooks/useJobTitles";
import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import { isValidEntityId } from "@/lib/managementApi";
import { checkJobTitleResult, jobTitleMessage, jobTitleRequestErrors, jobTitleRoot } from "@/lib/jobTitle";
import { JobTitleUncertainError } from "@/services/jobTitle.services";
import type { JobTitle, JobTitleAttempt } from "@/types/jobTitle";
import { JobTitleReadBoundary, JobTitleWriteNotice } from "./JobTitleFeedback";
import CreateJobTitleForm from "./CreateJobTitleForm";
import UpdateJobTitleForm from "./UpdateJobTitleForm";

export function JobTitleListPage() {
  const session = useSessionQuery();
  return <JobTitleList key={session.id} />;
}

function JobTitleList() {
  const query = useJobTitles(), mutation = useDeactivateJobTitle();
  const access = useAuthorization(), router = useRouter();
  const [selected, setSelected] = useState<{ row: JobTitle; sessionId: number } | null>(null);
  const [attempt, setAttempt] = useState<JobTitleAttempt>();
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const running = useRef(false), mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const pending = mutation.isPending || checking;
  const deactivate = async () => {
    if (!selected || running.current || pending || attempt) return;
    running.current = true;
    const context = captureSession(), target = selected;
    try {
      if (target.sessionId !== context.id) return;
      assertAccess(context.id, ACCESS.jobTitleDeactivate);
      setError("");
      const result = await mutation.mutateAsync(target.row.id);
      if (!mounted.current || !isCurrentSession(context)) return;
      setSelected(null);
      const message = jobTitleMessage(result.response.message, "Job Title berhasil dinonaktifkan.");
      if (result.synchronizationFailed)
        toast.warning(message + " Perubahan tersimpan, tetapi sinkronisasi tampilan gagal. Jangan ulangi tindakan.");
      else toast.success(message);
    } catch (failure: unknown) {
      if (!mounted.current || !isCurrentSession(context)) return;
      setSelected(null);
      if (failure instanceof JobTitleUncertainError)
        setAttempt({ id: target.row.id, payload: { is_active: false }, message: failure.message });
      else setError(jobTitleRequestErrors(failure).root);
    } finally { running.current = false; }
  };
  const check = async () => {
    if (!attempt || running.current) return;
    running.current = true;
    setChecking(true);
    const context = captureSession(), snapshot = attempt;
    try {
      const message = await checkJobTitleResult(snapshot);
      if (mounted.current && isCurrentSession(context)) setAttempt({ ...snapshot, message });
    } catch {
      if (mounted.current && isCurrentSession(context)) setAttempt({ ...snapshot,
        message: "Pemeriksaan gagal atau ditolak. Hasil penonaktifan masih belum pasti.",
      });
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  const columns: ColumnDef<JobTitle>[] = [
    { accessorKey: "job_title", header: "Job Title", cell: ({ row }) => row.original.job_title ?? "—" },
    { accessorKey: "unit_kerja", header: "Unit Kerja", cell: ({ row }) => row.original.unit_kerja ?? "—" },
    { accessorKey: "unit_kerja_code", header: "Kode Unit Kerja", cell: ({ row }) => row.original.unit_kerja_code ?? "—" },
    { accessorKey: "jenis_jabatan", header: "Jenis Jabatan", cell: ({ row }) => row.original.jenis_jabatan ?? "—" },
    { id: "is_active", accessorFn: (row) => row.is_active ? "Active" : "Inactive", header: "Status" },
    { id: "actions", header: "Actions", enableGlobalFilter: false, cell: ({ row }) => (
      <div className="flex items-center gap-1">
        <DataTablesActions row={row.original} variant="inline"
          onView={access.can(ACCESS.jobTitleDetail) ? (item) => {
            if (access.can(ACCESS.jobTitleDetail)) router.push(jobTitleRoot + "/" + item.id);
          } : undefined}
          editHref={access.can(ACCESS.jobTitleUpdate) ? jobTitleRoot + "/update/" + row.original.id : undefined} />
        {row.original.is_active && access.can(ACCESS.jobTitleDeactivate) && (
          <Button type="button" variant="ghost" size="icon" title="Nonaktifkan" aria-label={"Nonaktifkan " + (row.original.job_title ?? "Job Title")}
            disabled={pending || !!attempt} onClick={() => {
              if (!running.current && access.can(ACCESS.jobTitleDeactivate))
                setSelected({ row: row.original, sessionId: captureSession().id });
            }}>
            <Power className="h-4 w-4 text-red-600" />
          </Button>
        )}
      </div>
    ) },
  ];
  const { table, globalFilter, setGlobalFilter } = useDataTable({ data: query.data?.data ?? [], columns });
  return (
    <JobTitleReadBoundary data={query.data} error={query.error} fetching={query.isFetching} retry={() => { void query.refetch(); }}>
      {error && <p role="alert">{error}</p>}
      {attempt && <JobTitleWriteNotice attempt={attempt} pending={pending} onCheck={() => { void check(); }} />}
      <DataTables table={table} title="Job Title"
        toolbar={<DataTablesSearch value={globalFilter} onChange={setGlobalFilter} />}
        actions={access.can(ACCESS.jobTitleCreate) && (
          <Button asChild className="bg-blue-600 hover:bg-blue-700">
            <Link href={jobTitleRoot + "/create"}><Plus className="h-4 w-4" />Tambah</Link>
          </Button>
        )} />
      <ConfirmDialogs open={!!selected && selected.sessionId === captureSession().id && access.can(ACCESS.jobTitleDeactivate)}
        onOpenChange={(open) => { if (!open && !running.current && !pending) setSelected(null); }}
        title="Nonaktifkan Job Title?"
        description={'Apakah Anda yakin ingin menonaktifkan Job Title "' + (selected?.row.job_title ?? "") + '"?'}
        confirmText="Nonaktifkan" cancelText="Tidak" loadingText="Menonaktifkan..." closeOnConfirm={false}
        loading={pending} onConfirm={() => { void deactivate(); }} />
    </JobTitleReadBoundary>
  );
}

function JobTitleReader({ children }: { children: (row: JobTitle) => ReactNode }) {
  const params = useParams(), session = useSessionQuery();
  const id = typeof params.id === "string" && /^[1-9]\d*$/.test(params.id) ? Number(params.id) : NaN;
  const query = useJobTitle(id);
  if (!isValidEntityId(id)) return <p role="alert">ID Job Title tidak valid.</p>;
  return (
    <JobTitleReadBoundary data={query.data} error={query.error} fetching={query.isFetching} retry={() => { void query.refetch(); }}>
      {query.data?.data.id === id && <Fragment key={session.id + ":" + id}>{children(query.data.data)}</Fragment>}
    </JobTitleReadBoundary>
  );
}

export function JobTitleCreatePage() {
  const session = useSessionQuery();
  return <CreateJobTitleForm key={session.id} />;
}

export function JobTitleUpdatePage() {
  return <JobTitleReader>{(row) => <UpdateJobTitleForm jobTitle={row} />}</JobTitleReader>;
}

export function JobTitleDetailPage() {
  const access = useAuthorization();
  return (
    <JobTitleReader>{(row) => (
      <div className="max-w-4xl space-y-6">
        <Button asChild variant="outline"><Link href={jobTitleRoot}>Kembali</Link></Button>
        <h1 className="text-2xl font-bold">Detail Job Title</h1>
        <dl className="grid gap-6 rounded-lg border p-6 md:grid-cols-2">
          {[
            ["Job Title", row.job_title], ["Unit Kerja", row.unit_kerja],
            ["Kode Unit Kerja", row.unit_kerja_code], ["Jenis Jabatan", row.jenis_jabatan],
            ["Status", row.is_active ? "Active" : "Inactive"],
          ].map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="break-words">{value ?? "—"}</dd></div>)}
        </dl>
        {access.can(ACCESS.jobTitleUpdate) && <Button asChild className="bg-blue-600 hover:bg-blue-700"><Link href={jobTitleRoot + "/update/" + row.id}>Edit Job Title</Link></Button>}
      </div>
    )}</JobTitleReader>
  );
}
