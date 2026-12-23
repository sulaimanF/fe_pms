"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  usePeopleAccess,
  usePeopleLookups,
  useUpdatePeople,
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
  peopleChanges,
  peopleValues,
  updatePeopleSchema,
} from "@/validations/peopleSchema";
import type { PeopleFormValues } from "@/validations/peopleSchema";
import type { People, PeopleAttempt } from "@/types/people";
import PeopleFields from "./PeopleFields";
import {
  applyPeopleErrors,
  PeopleWriteNotice,
  peopleValidationErrors,
} from "./PeopleFeedback";

export default function UpdatePeopleForm({ person }: { person: People }) {
  const [baseline] = useState(person);
  const access = usePeopleAccess(ACCESS.peopleUpdate),
    lookups = usePeopleLookups(access.allowed);
  const mutation = useUpdatePeople(baseline.id),
    router = useRouter();
  const form = useForm<PeopleFormValues>({
    defaultValues: peopleValues(baseline),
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
    const context = captureSession();
    try {
      assertPeopleAccess(context.id, ACCESS.peopleUpdate);
      form.clearErrors();
      if (person.source !== baseline.source) {
        form.setError("root", {
          message:
            "Sumber People telah berubah. Muat ulang detail sebelum menyimpan.",
        });
        return;
      }
      const parsed = updatePeopleSchema.safeParse(
        peopleChanges(values, baseline),
      );
      if (!parsed.success) {
        applyPeopleErrors(form, peopleValidationErrors(parsed.error));
        return;
      }
      const payload = parsed.data;
      if (!Object.keys(payload).length) {
        form.setError("root", {
          message: "Belum ada perubahan untuk disimpan.",
        });
        return;
      }
      if (
        payload.job_title_id !== undefined &&
        (!lookups.allowed ||
          lookups.titles.error ||
          !lookups.titles.data?.data.some(
            (item) =>
              item.id === payload.job_title_id &&
              item.is_active &&
              !item.deleted_at,
          ))
      ) {
        form.setError("jobTitleId", {
          message: "Pilih Job Title aktif dari pilihan yang berhasil dimuat.",
        });
        return;
      }
      if (
        payload.outlet_id !== undefined &&
        (!lookups.allowed ||
          lookups.outlets.error ||
          !lookups.outlets.data?.data.some(
            (item) =>
              item.id === payload.outlet_id &&
              item.is_active &&
              !item.deleted_at,
          ))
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
          "People berhasil diperbarui.",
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
            operation: "update",
            payload: snapshot,
            id: baseline.id,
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
            "Pemeriksaan gagal atau ditolak. Hasil update sebelumnya masih belum pasti.",
        });
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  return (
    <form
      onSubmit={(event) => {
        void form.handleSubmit(submit)(event);
      }}
      className="space-y-6"
      aria-busy={pending}
    >
      <h1 className="text-2xl font-semibold">Update People</h1>
      <p className="text-sm text-muted-foreground">
        Source: {baseline.source === "ad" ? "AD" : "Manual"}
      </p>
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
            existing={baseline}
            identityEditable={baseline.source === "manual"}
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
          disabled={!access.allowed || pending || saved || !!attempt}
        >
          {pending ? "Memproses..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
