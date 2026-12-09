"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import ParameterFields from "./ParameterFields";
import { moduleFields } from "./moduleFieldDefinitions";
import {
  ParameterWriteNotice,
  parameterRequestErrors,
  parameterValidationErrors,
} from "./ParameterFeedback";
import type { ParameterAttempt } from "./ParameterFeedback";
import { useCreateModule } from "@/hooks/useModuleManagement";
import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import {
  checkModuleResult,
  moduleMessage,
  moduleRoots,
} from "@/lib/moduleManagement";
import { ModuleWriteUncertainError } from "@/services/moduleManagement.services";
import {
  createModuleSchema,
  buildModule,
  emptyModule,
} from "@/validations/moduleManagementSchema";
import type { ModuleValues } from "@/validations/moduleManagementSchema";

export default function CreateModuleForm() {
  const router = useRouter(),
    mutation = useCreateModule();
  const [values, setValues] = useState<ModuleValues>(() => ({
    ...emptyModule,
  }));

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
      const parsed = createModuleSchema.safeParse(values);
      if (!parsed.success) {
        setErrors(parameterValidationErrors(parsed.error));
        return;
      }
      const payload = buildModule(parsed.data);
      const snapshot = structuredClone(payload);
      setErrors({});
      try {
        const result = await mutation.mutateAsync(payload);
        if (!mounted.current || !isCurrentSession(context)) return;
        setSaved(true);
        const message = moduleMessage(
          result.response.message,
          "Module berhasil dibuat.",
        );
        if (result.synchronizationFailed)
          toast.warning(
            message +
              " Penyimpanan terkonfirmasi, tetapi sinkronisasi tampilan gagal. Jangan ulangi Save.",
          );
        else toast.success(message);
        router.push(moduleRoots.modules);
      } catch (error: unknown) {
        if (!mounted.current || !isCurrentSession(context)) return;
        if (error instanceof ModuleWriteUncertainError)
          setAttempt({
            payload: snapshot,
            id: error.entityId,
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
        "modules",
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
      <h1 className="text-2xl font-bold">Create Module</h1>
      {errors.root && <p role="alert">{errors.root}</p>}
      {attempt && (
        <ParameterWriteNotice
          attempt={attempt}
          pending={pending}
          onCheck={() => {
            void check();
          }}
          onRelease={() => {
            if (running.current) return;
            if (attempt.id) router.push(moduleRoots.modules + "/" + attempt.id);
            else setAttempt(undefined);
          }}
        />
      )}
      <ParameterFields
        values={values}
        fields={moduleFields}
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
          onClick={() => router.push(moduleRoots.modules)}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700"
          disabled={pending || saved || !!attempt}
        >
          {pending ? "Memproses..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
