import type { ParameterField } from "./ParameterFields";

export const moduleCommonFields: ParameterField[] = [
  { name: "code", label: "Kode", required: true, maxLength: 50 },
  { name: "name", label: "Nama", required: true, maxLength: 150 },
  { name: "description", label: "Deskripsi", kind: "textarea" },
  { name: "configuration", label: "Konfigurasi", kind: "textarea" },
  { name: "is_active", label: "Aktif", kind: "boolean" },
  { name: "sort_order", label: "Urutan", required: true },
];
export const moduleFields: ParameterField[] = [
  ...moduleCommonFields.slice(0, 2),
  { name: "slug", label: "Slug", maxLength: 150 },
  ...moduleCommonFields.slice(2),
];
