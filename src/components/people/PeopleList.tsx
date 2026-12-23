"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Power, PowerOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import DataTables from "@/components/tables/DataTables";
import DataTablesActions from "@/components/tables/DataTablesActions";
import DataTablesSearch from "@/components/tables/DataTablesSearch";
import ConfirmDialogs from "@/components/dialogs/ConfirmDialogs";
import {
  useDeletePeople,
  usePeopleAccess,
  usePeopleKanwil,
  usePeopleTable,
} from "@/hooks/usePeople";
import { ACCESS } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import {
  assertPeopleAccess,
  checkPeopleResult,
  peopleMessage,
  peopleReadRejected,
  peopleRegion,
  peopleRequestErrors,
  peopleRoot,
} from "@/lib/people";
import { PeopleWriteUncertainError } from "@/services/people.services";
import type { People, PeopleAttempt } from "@/types/people";
import { PeopleReadBoundary, PeopleWriteNotice } from "./PeopleFeedback";
import PeopleAdDialog from "./PeopleAdDialog";
import PeopleStatusDialog from "./PeopleStatusDialog";

export default function PeopleList() {
  const access = usePeopleAccess(ACCESS.peopleList),
    router = useRouter();
  const kanwil = usePeopleKanwil(),
    mutation = useDeletePeople();
  const [adOpen, setAdOpen] = useState(false);
  const [statusPerson, setStatusPerson] = useState<People>();
  const [selected, setSelected] = useState<{
    person: People;
    sessionId: number;
  } | null>(null);
  const [attempt, setAttempt] = useState<PeopleAttempt>(),
    [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const pending = mutation.isPending || checking;
  const regions = !peopleReadRejected(kanwil.error)
    ? (kanwil.data?.data ?? [])
    : [];
  const confirmDelete = async () => {
    if (!selected || running.current || pending || attempt) return;
    running.current = true;
    const context = captureSession(),
      target = selected;
    try {
      if (target.sessionId !== context.id) return;
      assertPeopleAccess(context.id, ACCESS.peopleDelete);
      setError("");
      const result = await mutation.mutateAsync(target.person.id);
      if (!mounted.current || !isCurrentSession(context)) return;
      setSelected(null);
      const message = peopleMessage(
        result.response.message,
        "People berhasil dihapus.",
      );
      if (result.synchronizationFailed)
        toast.warning(
          message +
            " Penghapusan terkonfirmasi, tetapi sinkronisasi tampilan gagal.",
        );
      else toast.success(message);
    } catch (failure: unknown) {
      if (!mounted.current || !isCurrentSession(context)) return;
      setSelected(null);
      if (failure instanceof PeopleWriteUncertainError)
        setAttempt({
          operation: "delete",
          id: target.person.id,
          payload: {},
          message: failure.message,
        });
      else setError(peopleRequestErrors(failure).root);
    } finally {
      running.current = false;
    }
  };
  const check = async () => {
    if (!attempt || running.current) return;
    running.current = true;
    setChecking(true);
    const context = captureSession(),
      snapshot = attempt;
    try {
      const message = await checkPeopleResult(snapshot);
      if (mounted.current && isCurrentSession(context))
        setAttempt({ ...snapshot, message });
    } catch {
      if (mounted.current && isCurrentSession(context))
        setAttempt({
          ...snapshot,
          message:
            "Pemeriksaan gagal atau ditolak. Hasil sebelumnya masih belum pasti.",
        });
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  const columns: ColumnDef<People>[] = [
    { accessorKey: "name", header: "Nama" },
    {
      accessorKey: "nip",
      header: "NIP",
      cell: ({ row }) => row.original.nip ?? "—",
    },
    {
      accessorKey: "position",
      header: "Jabatan",
      cell: ({ row }) => row.original.position ?? "—",
    },
    {
      id: "jobTitle",
      header: "Job Title",
      accessorFn: (person) => person.job_title?.job_title ?? "—",
    },
    {
      id: "outlet",
      header: "Lokasi Outlet",
      accessorFn: (person) => person.outlet?.name ?? "—",
    },
    {
      id: "outletCode",
      header: "Kode Outlet",
      accessorFn: (person) => person.outlet?.code ?? "—",
    },
    {
      id: "region",
      header: "Kanwil",
      accessorFn: (person) => peopleRegion(person, regions),
    },
    {
      id: "source",
      header: "Source",
      accessorFn: (person) => (person.source === "ad" ? "AD" : "Manual"),
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (person) => (person.is_active ? "Active" : "Inactive"),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <DataTablesActions
            row={row.original}
            variant="inline"
            onView={
              access.can(ACCESS.peopleDetail)
                ? (person) => {
                    if (access.can(ACCESS.peopleDetail))
                      router.push(peopleRoot + "/" + person.id);
                  }
                : undefined
            }
            editHref={
              access.can(ACCESS.peopleDetail) && access.can(ACCESS.peopleUpdate)
                ? peopleRoot + "/update/" + row.original.id
                : undefined
            }
            onDelete={
              access.can(ACCESS.peopleDelete) && !pending && !attempt
                ? (person) => {
                    if (!running.current && access.can(ACCESS.peopleDelete))
                      setSelected({ person, sessionId: captureSession().id });
                  }
                : undefined
            }
          />
          {access.can(ACCESS.peopleUpdate) && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending || !!attempt}
              title={
                row.original.is_active
                  ? "Nonaktifkan People"
                  : "Aktifkan People"
              }
              aria-label={
                (row.original.is_active ? "Nonaktifkan " : "Aktifkan ") +
                row.original.name
              }
              onClick={() => {
                if (!running.current && access.can(ACCESS.peopleUpdate))
                  setStatusPerson(row.original);
              }}
            >
              {row.original.is_active ? (
                <PowerOff className="h-4 w-4 text-amber-600" />
              ) : (
                <Power className="h-4 w-4 text-green-600" />
              )}
            </Button>
          )}
        </div>
      ),
    },
  ];
  const { table, query, search, setSearch, searchPending } =
    usePeopleTable(columns);
  return (
    <PeopleReadBoundary
      data={query.data}
      error={query.error}
      fetching={query.isFetching}
      retry={() => {
        void query.refetch();
      }}
    >
      {error && <p role="alert">{error}</p>}
      {!!kanwil.error && (
        <p role="alert" className="text-sm">
          Informasi Kanwil gagal dimuat.{" "}
          <Button
            variant="outline"
            disabled={kanwil.isFetching}
            onClick={() => {
              void kanwil.refetch();
            }}
          >
            Coba lagi
          </Button>
        </p>
      )}
      {attempt && (
        <PeopleWriteNotice
          attempt={attempt}
          pending={pending}
          onCheck={() => {
            void check();
          }}
        />
      )}
      <DataTables
        table={table}
        title="People Management"
        loading={query.isPlaceholderData || searchPending}
        toolbar={
          <DataTablesSearch
            value={search}
            onChange={setSearch}
            placeholder="Cari nama atau NIP..."
          />
        }
        actions={
          access.can(ACCESS.peopleCreate) && (
            <div className="flex flex-wrap gap-2">
              <Button
                className="bg-blue-600 hover:bg-blue-700"
                onClick={() => setAdOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Add from User AD
              </Button>
              <Button asChild className="bg-blue-600 hover:bg-blue-700">
                <Link href={peopleRoot + "/create"}>
                  <Plus className="h-4 w-4" />
                  Add Manually
                </Link>
              </Button>
            </div>
          )
        }
      />
      <ConfirmDialogs
        open={
          !!selected &&
          selected.sessionId === captureSession().id &&
          access.can(ACCESS.peopleDelete)
        }
        onOpenChange={(open) => {
          if (!open && !running.current && !pending) setSelected(null);
        }}
        title="Hapus People?"
        description={
          'Apakah Anda yakin ingin menghapus People "' +
          (selected?.person.name ?? "") +
          '"?'
        }
        confirmText="Hapus"
        cancelText="Tidak"
        loadingText="Menghapus..."
        closeOnConfirm={false}
        loading={pending}
        onConfirm={() => {
          void confirmDelete();
        }}
      />
      {adOpen && access.can(ACCESS.peopleCreate) && (
        <PeopleAdDialog onClose={() => setAdOpen(false)} />
      )}
      {statusPerson && access.can(ACCESS.peopleUpdate) && (
        <PeopleStatusDialog
          key={captureSession().id + ":" + statusPerson.id}
          person={statusPerson}
          onClose={() => setStatusPerson(undefined)}
          onUncertain={setAttempt}
        />
      )}
    </PeopleReadBoundary>
  );
}
