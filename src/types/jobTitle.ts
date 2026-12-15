export interface JobTitle {
  id: number;
  job_title: string | null;
  unit_kerja: string | null;
  unit_kerja_code: string | null;
  jenis_jabatan: string | null;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface JobTitleRequest {
  job_title: string;
  unit_kerja: string | null;
  unit_kerja_code: string | null;
  jenis_jabatan: string | null;
  is_active: boolean;
}

export interface JobTitleFilters {
  search?: string;
  unit_kerja_code?: string;
  jenis_jabatan?: string;
  is_active?: boolean;
}

export interface JobTitleValues {
  job_title: string;
  unit_kerja: string;
  unit_kerja_code: string;
  jenis_jabatan: string;
  is_active: boolean;
}

export interface JobTitleAttempt {
  payload: Partial<JobTitleRequest>;
  id?: number;
  message: string;
}
