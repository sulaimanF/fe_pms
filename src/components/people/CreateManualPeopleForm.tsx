"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  useCreatePeople,
  usePeopleAccess,
  usePeopleLookups,
} from "@/hooks/usePeople";
import {
  assertPeopleAccess,
  checkPeopleResult,
  peopleMessage,
  peopleRequestErrors,
  peopleRoot,
} from "@/lib/people";
import { ACCESS } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import { PeopleWriteUncertainError } from "@/services/people.services";
import {
  buildPeople,
  createManualPeopleSchema,
  emptyPeople,
} from "@/validations/peopleSchema";
import type { PeopleFormValues } from "@/validations/peopleSchema";
import type { PeopleAttempt } from "@/types/people";
import PeopleFields from "./PeopleFields";
import { applyPeopleErrors, PeopleWriteNotice } from "./PeopleFeedback";

export default function CreateManualPeopleForm() {
  const access = usePeopleAccess(ACCESS.peopleCreate),
    lookups = usePeopleLookups(access.allowed);
  const mutation = useCreatePeople(),
    router = useRouter();
  const form = useForm<PeopleFormValues>({
    resolver: zodResolver(createManualPeopleSchema),
    defaultValues: { ...emptyPeople },
  });
  const [attempt, setAttempt] = useState<PeopleAttempt>(),
    [checking, setChecking] = useState(false),
    [saved, setSaved] = useState(false);
  const running = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const pending = mutation.isPending || checking;
  const submit = async (values: PeopleFormValues) => {
    if (running.current || pending || saved || attempt) return;
    running.current = true;
    const context = captureSession(),
      payload = buildPeople(values);
    try {
      assertPeopleAccess(context.id, ACCESS.peopleCreate);
      form.clearErrors();
      if (
        !lookups.allowed ||
        lookups.titles.error ||
        !lookups.titles.data?.data.some(
          (item) =>
            item.id === payload.job_title_id &&
            item.is_active &&
            !item.deleted_at,
        )
      ) {
        form.setError("jobTitleId", {
          message: "Pilih Job Title aktif dari pilihan yang berhasil dimuat.",
        });
        return;
      }
      if (
        lookups.outlets.error ||
        !lookups.outlets.data?.data.some(
          (item) =>
            item.id === payload.outlet_id && item.is_active && !item.deleted_at,
        )
      ) {
        form.setError("outletId", {
          message: "Pilih Outlet aktif dari pilihan yang berhasil dimuat.",
        });
        return;
      }
      const snapshot = structuredClone(payload);
      try {
        const result = await mutation.mutateAsync(payload);
        if (!mounted.current || !isCurrentSession(context)) return;
        setSaved(true);
        const message = peopleMessage(
          result.response.message,
          "People berhasil dibuat.",
        );
        if (result.synchronizationFailed)
          toast.warning(
            message +
              " Data tersimpan, tetapi sinkronisasi tampilan gagal. Jangan ulangi Save.",
          );
        else toast.success(message);
        router.push(peopleRoot);
      } catch (error: unknown) {
        if (!mounted.current || !isCurrentSession(context)) return;
        if (error instanceof PeopleWriteUncertainError)
          setAttempt({
            operation: "create",
            payload: snapshot,
            id: error.entityId,
            message: error.message,
          });
        else applyPeopleErrors(form, peopleRequestErrors(error));
      }
    } catch (error: unknown) {
      if (mounted.current && isCurrentSession(context))
        applyPeopleErrors(form, peopleRequestErrors(error));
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
            "Pemeriksaan gagal atau ditolak. Hasil create sebelumnya masih belum pasti.",
        });
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  const unavailable =
    !lookups.allowed ||
    !lookups.titles.data ||
    !!lookups.titles.error ||
    !lookups.outlets.data ||
    !!lookups.outlets.error;
  return (
    <form
      onSubmit={(event) => {
        void form.handleSubmit(submit)(event);
      }}
      className="space-y-6"
      aria-busy={pending}
    >
      <h1 className="text-2xl font-semibold">Add People Manually</h1>
      {attempt && (
        <PeopleWriteNotice
          attempt={attempt}
          pending={pending}
          onCheck={() => {
            void check();
          }}
        />
      )}
      <Card>
        <CardContent className="p-6">
          <PeopleFields
            form={form}
            lookups={lookups}
            identityEditable
            disabled={pending || saved}
          />
          {form.formState.errors.root?.message && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {form.formState.errors.root.message}
            </p>
          )}
        </CardContent>
      </Card>
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => router.push(peopleRoot)}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700"
          disabled={
            !access.allowed || pending || saved || !!attempt || unavailable
          }
        >
          {pending ? "Memproses..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
