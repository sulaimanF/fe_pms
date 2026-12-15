"use client";

import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import type { JobTitleValues } from "@/types/jobTitle";

export default function JobTitleFields({ values, errors, disabled, nameRequired = true, onChange }: {
  values: JobTitleValues;
  errors: Record<string, string>;
  disabled: boolean;
  nameRequired?: boolean;
  onChange: (name: keyof JobTitleValues, value: string | boolean) => void;
}) {
  const fields = [
    { name: "job_title", label: "Job Title", maxLength: 255 },
    { name: "unit_kerja", label: "Unit Kerja", maxLength: 50 },
    { name: "unit_kerja_code", label: "Kode Unit Kerja", maxLength: 50 },
    { name: "jenis_jabatan", label: "Jenis Jabatan", maxLength: 50 },
  ] as const;
  return (
    <fieldset disabled={disabled} className="grid gap-x-8 gap-y-6 md:grid-cols-[180px_1fr]">
      {fields.map((field) => (
        <div key={field.name} className="contents">
          <label htmlFor={"job-title-" + field.name}>{field.label}{field.name === "job_title" && nameRequired && <span className="text-red-500"> *</span>}</label>
          <div className="space-y-1">
            <Input id={"job-title-" + field.name} value={values[field.name]} maxLength={field.maxLength}
              disabled={disabled} required={field.name === "job_title" && nameRequired}
              aria-invalid={!!errors[field.name]} aria-describedby={errors[field.name] ? "job-title-" + field.name + "-error" : undefined}
              onChange={(event) => onChange(field.name, event.target.value)} />
            {errors[field.name] && <p role="alert" id={"job-title-" + field.name + "-error"} className="text-sm text-red-600">{errors[field.name]}</p>}
          </div>
        </div>
      ))}
      <label htmlFor="job-title-is-active">Aktif</label>
      <div className="space-y-1">
        <Checkbox id="job-title-is-active" disabled={disabled} checked={values.is_active}
          aria-invalid={!!errors.is_active} onCheckedChange={(value) => onChange("is_active", value === true)} />
        {errors.is_active && <p role="alert" className="text-sm text-red-600">{errors.is_active}</p>}
      </div>
    </fieldset>
  );
}
