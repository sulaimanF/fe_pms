"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import TemplateModuleFields from "./TemplateModuleFields";
import {
  ParameterWriteNotice,
  parameterRequestErrors,
  parameterValidationErrors,
} from "./ParameterFeedback";
import type { ParameterAttempt } from "./ParameterFeedback";
import {
  useUpdateTemplateModule,
  useModuleList,
} from "@/hooks/useModuleManagement";
import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import {
  checkModuleResult,
  moduleMessage,
  moduleRoots,
} from "@/lib/moduleManagement";
import { ModuleWriteUncertainError } from "@/services/moduleManagement.services";
import {
  updateTemplateModuleSchema,
  templateModuleChanges,
  templateModuleValues,
} from "@/validations/moduleManagementSchema";
import type { TemplateModuleValues } from "@/validations/moduleManagementSchema";
import type { TemplateModule } from "@/types/moduleManagement";

export default function UpdateTemplateModuleForm({
  entity,
}: {
  entity: TemplateModule;
}) {
  const router = useRouter(),
    mutation = useUpdateTemplateModule(entity.id);
  const modules = useModuleList("modules");
  const modulesReady = !!modules.data && !modules.error;
  const [values, setValues] = useState<TemplateModuleValues>(() =>
    templateModuleValues(entity),
  );
  const baseline = useRef(templateModuleValues(entity));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState<ParameterAttempt>();
  const [checking, setChecking] = useState(false),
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
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (running.current || pending || attempt || saved) return;
    running.current = true;
    const context = captureSession();
    try {
      assertAccess(context.id, ACCESS.dashboard);
      const parsed = updateTemplateModuleSchema.safeParse(values);
      if (!parsed.success) {
        setErrors(parameterValidationErrors(parsed.error));
        return;
      }
      if (
        parsed.data.module_id !== baseline.current.module_id &&
        (!modulesReady ||
          !modules.data?.data.some(
            (row) => row.id === Number(parsed.data.module_id),
          ))
      ) {
        setErrors({
          module_id: "Module belum dapat diverifikasi dari pilihan backend.",
        });
        return;
      }
      const payload = templateModuleChanges(parsed.data, baseline.current);
      if (!Object.keys(payload).length) {
        setErrors({ root: "Tidak ada perubahan untuk disimpan." });
        return;
      }
      const snapshot = structuredClone(payload);
      setErrors({});
      try {
        const result = await mutation.mutateAsync(payload);
        if (!mounted.current || !isCurrentSession(context)) return;
        setSaved(true);
        const message = moduleMessage(
          result.response.message,
          "Template Module berhasil diperbarui.",
        );
        if (result.synchronizationFailed)
          toast.warning(
            message +
              " Penyimpanan terkonfirmasi, tetapi sinkronisasi tampilan gagal. Jangan ulangi Save.",
          );
        else toast.success(message);
        router.push(moduleRoots.templates);
      } catch (error: unknown) {
        if (!mounted.current || !isCurrentSession(context)) return;
        if (error instanceof ModuleWriteUncertainError)
          setAttempt({
            payload: snapshot,
            id: entity.id,
            filters: {},
            message: error.message,
          });
        else setErrors(parameterRequestErrors(error));
      }
    } catch (error: unknown) {
      if (mounted.current && isCurrentSession(context))
        setErrors(parameterRequestErrors(error));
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
      const message = await checkModuleResult(
        "templates",
        snapshot.payload,
        snapshot.id,
      );
      if (mounted.current && isCurrentSession(context))
        setAttempt({ ...snapshot, message });
    } catch {
      if (mounted.current && isCurrentSession(context))
        setAttempt({
          ...snapshot,
          message:
            "Pemeriksaan gagal atau ditolak. Hasil penyimpanan sebelumnya masih belum pasti.",
        });
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6" aria-busy={pending}>
      <h1 className="text-2xl font-bold">Update Template Module</h1>
      {errors.root && <p role="alert">{errors.root}</p>}
      {modules.error ? (
        <p role="alert">
          Pilihan Module gagal dimuat. Draft tetap dipertahankan.{" "}
          <Button
            type="button"
            variant="outline"
            disabled={pending || modules.isFetching}
            onClick={() => {
              void modules.refetch();
            }}
          >
            Coba lagi
          </Button>
        </p>
      ) : !modules.data ? (
        <p role="status">Memuat pilihan Module...</p>
      ) : modules.data.data.length === 0 ? (
        <p role="status">Belum ada Module yang dapat dipilih.</p>
      ) : null}
      {attempt && (
        <ParameterWriteNotice
          attempt={attempt}
          pending={pending}
          onCheck={() => {
            void check();
          }}
          onRelease={() => {
            if (running.current) return;
            setAttempt(undefined);
          }}
        />
      )}
      <TemplateModuleFields
        values={values}
        modules={modules.data?.data ?? []}
        ready={modulesReady}
        currentLabel={entity.module?.name ?? "Module #" + entity.module_id}
        errors={errors}
        disabled={pending || saved}
        onChange={(name, value) =>
          setValues((previous) => ({ ...previous, [name]: value }))
        }
      />
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => router.push(moduleRoots.templates)}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700"
          disabled={pending || saved || !!attempt}
        >
          {pending ? "Memproses..." : "Update"}
        </Button>
      </div>
    </form>
  );
}
