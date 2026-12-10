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
  useUpdateSurveyModule,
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
  surveyModuleChanges,
  surveyModuleValues,
  updateSurveyModuleSchema,
} from "@/validations/surveyModuleSchema";
import type { SurveyModule, SurveyModuleRequest } from "@/types/surveyModule";

export default function UpdateSurveyModuleForm({
  survey,
}: {
  survey: SurveyModule;
}) {
  const router = useRouter(),
    mutation = useUpdateSurveyModule(survey.id),
    { modules, templates } = useSurveyModuleLookups();
  const [values, setValues] = useState(() => surveyModuleValues(survey));
  const baseline = useRef(surveyModuleValues(survey));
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
      const parsed = updateSurveyModuleSchema.safeParse(values);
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
          module_id: "Module baru belum dapat diverifikasi dari lookup.",
        });
        return;
      }
      if (
        parsed.data.template_module_id !==
          baseline.current.template_module_id &&
        (!templatesReady ||
          !templates.data?.data.some(
            (row) => row.id === Number(parsed.data.template_module_id),
          ))
      ) {
        setErrors({
          template_module_id:
            "Template Module baru belum dapat diverifikasi dari lookup.",
        });
        return;
      }
      const payload = surveyModuleChanges(parsed.data, baseline.current);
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
        const message = surveyModuleMessage(
          result.response.message,
          "Survey Module berhasil diperbarui.",
        );
        if (result.synchronizationFailed)
          toast.warning(
            message +
              " Penyimpanan terkonfirmasi, tetapi sinkronisasi tampilan gagal. Jangan ulangi Update.",
          );
        else toast.success(message);
        router.push(surveyModuleRoot);
      } catch (error: unknown) {
        if (!mounted.current || !isCurrentSession(context)) return;
        if (error instanceof SurveyModuleUncertainError)
          setAttempt({
            payload: snapshot,
            id: survey.id,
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
        survey.id,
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
      <h1 className="text-2xl font-bold">Update Survey Module</h1>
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
            if (!running.current) setAttempt(undefined);
          }}
        />
      )}
      <SurveyModuleFields
        values={values}
        modules={modules.data?.data ?? []}
        templates={templates.data?.data ?? []}
        moduleLabel={survey.module?.name ?? "Module #" + survey.module_id}
        templateLabel={
          survey.template_module?.name ??
          "Template Module #" + survey.template_module_id
        }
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
          disabled={pending || saved || !!attempt}
        >
          {pending ? "Memproses..." : "Update"}
        </Button>
      </div>
    </form>
  );
}
