"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import SurveyModuleFields, {
  SurveyModuleLookupFeedback,
} from "./SurveyModuleFields";
import {
  ParameterWriteNotice,
  parameterRequestErrors,
  parameterValidationErrors,
} from "./ParameterFeedback";
import type { ParameterAttempt } from "./ParameterFeedback";
import {
  useCreateSurveyModule,
  useSurveyModuleLookups,
} from "@/hooks/useSurveyModules";
import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import {
  checkSurveyModuleResult,
  surveyModuleMessage,
  surveyModuleRoot,
} from "@/lib/surveyModule";
import { SurveyModuleUncertainError } from "@/services/surveyModule.services";
import {
  buildSurveyModule,
  createSurveyModuleSchema,
  emptySurveyModule,
} from "@/validations/surveyModuleSchema";
import type { SurveyModuleRequest } from "@/types/surveyModule";

export default function CreateSurveyModuleForm() {
  const router = useRouter(),
    mutation = useCreateSurveyModule(),
    { modules, templates } = useSurveyModuleLookups();
  const [values, setValues] = useState(() => ({ ...emptySurveyModule }));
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
  const modulesReady = !!modules.data && !modules.error,
    templatesReady = !!templates.data && !templates.error;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (running.current || pending || attempt || saved) return;
    running.current = true;
    const context = captureSession();
    try {
      assertAccess(context.id, ACCESS.dashboard);
      const parsed = createSurveyModuleSchema.safeParse(values);
      if (!parsed.success) {
        setErrors(parameterValidationErrors(parsed.error));
        return;
      }
      if (
        !modulesReady ||
        !modules.data?.data.some(
          (row) => row.id === Number(parsed.data.module_id),
        )
      ) {
        setErrors({
          module_id:
            "Pilihan Module belum tersedia atau tidak dapat diverifikasi.",
        });
        return;
      }
      if (
        !templatesReady ||
        !templates.data?.data.some(
          (row) => row.id === Number(parsed.data.template_module_id),
        )
      ) {
        setErrors({
          template_module_id:
            "Pilihan Template Module belum tersedia atau tidak dapat diverifikasi.",
        });
        return;
      }
      const payload = buildSurveyModule(parsed.data),
        snapshot = structuredClone(payload);
      setErrors({});
      try {
        const result = await mutation.mutateAsync(payload);
        if (!mounted.current || !isCurrentSession(context)) return;
        setSaved(true);
        const message = surveyModuleMessage(
          result.response.message,
          "Survey Module berhasil dibuat.",
        );
        if (result.synchronizationFailed)
          toast.warning(
            message +
              " Penyimpanan terkonfirmasi, tetapi sinkronisasi tampilan gagal. Jangan ulangi Save.",
          );
        else toast.success(message);
        router.push(surveyModuleRoot);
      } catch (error: unknown) {
        if (!mounted.current || !isCurrentSession(context)) return;
        if (error instanceof SurveyModuleUncertainError)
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
      const message = await checkSurveyModuleResult(
        snapshot.payload as Partial<SurveyModuleRequest>,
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
      <h1 className="text-2xl font-bold">Create Survey Module</h1>
      {errors.root && <p role="alert">{errors.root}</p>}
      <SurveyModuleLookupFeedback
        loading={modules.isFetching || templates.isFetching}
        error={!!modules.error || !!templates.error}
        empty={
          modules.data?.data.length === 0 || templates.data?.data.length === 0
        }
        retry={() => {
          void modules.refetch();
          void templates.refetch();
        }}
      />
      {attempt && (
        <ParameterWriteNotice
          attempt={attempt}
          pending={pending}
          onCheck={() => {
            void check();
          }}
          onRelease={() => {
            if (running.current) return;
            if (attempt.id) router.push(surveyModuleRoot + "/" + attempt.id);
            else setAttempt(undefined);
          }}
        />
      )}
      <SurveyModuleFields
        values={values}
        dateInputType="date-picker"
        modules={modules.data?.data ?? []}
        templates={templates.data?.data ?? []}
        modulesReady={modulesReady}
        templatesReady={templatesReady}
        modulesLoading={modules.isFetching}
        templatesLoading={templates.isFetching}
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
          onClick={() => router.push(surveyModuleRoot)}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700"
          disabled={
            pending || saved || !!attempt || !modulesReady || !templatesReady
          }
        >
          {pending ? "Memproses..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
