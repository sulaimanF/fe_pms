"use client";

import ParameterFields from "./ParameterFields";
import type { ParameterField } from "./ParameterFields";
import type { SurveyModuleValues } from "@/validations/surveyModuleSchema";
import { SURVEY_FORM_TYPES } from "@/types/surveyModule";
import type { ModuleLookup, TemplateModuleLookup } from "@/types/surveyModule";
import { Button } from "@/components/ui/button";

export function SurveyModuleLookupFeedback({
  loading,
  error,
  empty,
  retry,
}: {
  loading: boolean;
  error: boolean;
  empty: boolean;
  retry: () => void;
}) {
  return error ? (
    <p role="alert">
      Pilihan Module atau Template Module gagal dimuat. Draft tetap
      dipertahankan.{" "}
      <Button
        type="button"
        variant="outline"
        disabled={loading}
        onClick={retry}
      >
        Coba lagi
      </Button>
    </p>
  ) : !loading && empty ? (
    <p role="status">
      Module atau Template Module belum tersedia. Data tersebut perlu tersedia
      sebelum membuat Survey Module.
    </p>
  ) : null;
}

export default function SurveyModuleFields({
  values,
  modules,
  templates,
  moduleLabel,
  templateLabel,
  modulesReady,
  templatesReady,
  modulesLoading,
  templatesLoading,
  errors,
  disabled,
  dateInputType = "datetime",
  onChange,
}: {
  values: SurveyModuleValues;
  modules: ModuleLookup[];
  templates: TemplateModuleLookup[];
  moduleLabel?: string;
  templateLabel?: string;
  modulesReady: boolean;
  templatesReady: boolean;
  modulesLoading: boolean;
  templatesLoading: boolean;
  errors: Record<string, string>;
  disabled: boolean;
  dateInputType?: "date-picker" | "datetime";
  onChange: (name: string, value: string | boolean) => void;
}) {
  const moduleOptions = modules.map((row) => ({
    value: String(row.id),
    label: row.name + " (" + row.code + ")",
  }));
  const templateOptions = templates.map((row) => ({
    value: String(row.id),
    label:
      row.name +
      " (" +
      row.code +
      ")" +
      (row.module?.name ? " — " + row.module.name : ""),
  }));
  if (
    moduleLabel &&
    values.module_id &&
    !moduleOptions.some((row) => row.value === values.module_id)
  )
    moduleOptions.push({
      value: values.module_id,
      label: moduleLabel + " (pilihan tersimpan)",
    });
  if (
    templateLabel &&
    values.template_module_id &&
    !templateOptions.some((row) => row.value === values.template_module_id)
  )
    templateOptions.push({
      value: values.template_module_id,
      label: templateLabel + " (pilihan tersimpan)",
    });
  const fields: ParameterField[] = [
    {
      name: "module_id",
      label: "Module",
      kind: "select",
      required: true,
      readOnly: !modulesReady,
      options: moduleOptions,
      help: modulesLoading ? "Memuat pilihan Module..." : undefined,
    },
    {
      name: "template_module_id",
      label: "Template Module",
      kind: "select",
      required: true,
      readOnly: !templatesReady,
      options: templateOptions,
      help: templatesLoading ? "Memuat pilihan Template Module..." : undefined,
    },
    { name: "code", label: "Kode", required: true, maxLength: 50 },
    { name: "title", label: "Judul", required: true, maxLength: 200 },
    {
      name: "form_type",
      label: "Jenis Form",
      kind: "select",
      required: true,
      options: SURVEY_FORM_TYPES.map((value) => ({ value, label: value })),
    },
    { name: "description", label: "Deskripsi", kind: "textarea" },
    { name: "version", label: "Versi", required: true },
    { name: "sort_order", label: "Urutan", required: true },
    {
      name: "start_at",
      label: "Tanggal Mulai",
      kind: dateInputType,
    },
    {
      name: "end_at",
      label: "Tanggal Selesai",
      kind: dateInputType,
    },
    { name: "configuration", label: "Konfigurasi", kind: "textarea" },
  ];
  return (
    <ParameterFields
      values={values}
      fields={fields}
      errors={errors}
      disabled={disabled}
      onChange={onChange}
    />
  );
}
