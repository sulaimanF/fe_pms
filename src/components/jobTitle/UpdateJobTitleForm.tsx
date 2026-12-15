"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUpdateJobTitle } from "@/hooks/useJobTitles";
import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import { checkJobTitleResult, jobTitleMessage, jobTitleRequestErrors, jobTitleRoot, jobTitleValidationErrors } from "@/lib/jobTitle";
import { JobTitleUncertainError } from "@/services/jobTitle.services";
import { jobTitleChanges, jobTitleValues, updateJobTitleSchema } from "@/validations/jobTitleSchema";
import type { JobTitle, JobTitleAttempt, JobTitleValues } from "@/types/jobTitle";
import JobTitleFields from "./JobTitleFields";
import { JobTitleWriteNotice } from "./JobTitleFeedback";

export default function UpdateJobTitleForm({ jobTitle }: { jobTitle: JobTitle }) {
  const router = useRouter(), mutation = useUpdateJobTitle(jobTitle.id);
  const [baseline] = useState(() => jobTitleValues(jobTitle));
  const [values, setValues] = useState<JobTitleValues>(() => jobTitleValues(jobTitle));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState<JobTitleAttempt>();
  const [checking, setChecking] = useState(false), [saved, setSaved] = useState(false);
  const running = useRef(false), mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const pending = mutation.isPending || checking;
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (running.current || pending || attempt || saved) return;
    running.current = true;
    const context = captureSession();
    try {
      assertAccess(context.id, ACCESS.jobTitleUpdate);
      const parsed = updateJobTitleSchema.safeParse(jobTitleChanges(values, baseline));
      if (!parsed.success) {
        setErrors(jobTitleValidationErrors(parsed.error));
        return;
      }
      if (!Object.keys(parsed.data).length) {
        setErrors({ root: "Belum ada perubahan untuk disimpan." });
        return;
      }
      const snapshot = structuredClone(parsed.data);
      setErrors({});
      try {
        const result = await mutation.mutateAsync(parsed.data);
        if (!mounted.current || !isCurrentSession(context)) return;
        setSaved(true);
        const message = jobTitleMessage(result.response.message, "Job Title berhasil diperbarui.");
        if (result.synchronizationFailed)
          toast.warning(message + " Data tersimpan, tetapi sinkronisasi tampilan gagal. Jangan ulangi Save.");
        else toast.success(message);
        router.push(jobTitleRoot);
      } catch (error: unknown) {
        if (!mounted.current || !isCurrentSession(context)) return;
        if (error instanceof JobTitleUncertainError)
          setAttempt({ payload: snapshot, id: jobTitle.id, message: error.message });
        else setErrors(jobTitleRequestErrors(error));
      }
    } catch (error: unknown) {
      if (mounted.current && isCurrentSession(context)) setErrors(jobTitleRequestErrors(error));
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
        message: "Pemeriksaan gagal atau ditolak. Hasil penyimpanan sebelumnya masih belum pasti.",
      });
    } finally {
      running.current = false;
      if (mounted.current && isCurrentSession(context)) setChecking(false);
    }
  };
  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6" aria-busy={pending}>
      <h1 className="text-2xl font-bold">Update Job Title</h1>
      {errors.root && <p role="alert">{errors.root}</p>}
      {attempt && <JobTitleWriteNotice attempt={attempt} pending={pending} onCheck={() => { void check(); }} />}
      <JobTitleFields values={values} errors={errors} disabled={pending || saved} nameRequired={baseline.job_title !== ""}
        onChange={(name, value) => setValues((previous) => ({ ...previous, [name]: value }))} />
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={pending} onClick={() => router.push(jobTitleRoot)}>Batal</Button>
        <Button type="submit" className="bg-blue-600 hover:bg-blue-700" disabled={pending || saved || !!attempt}>
          {pending ? "Memproses..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
