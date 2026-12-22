import type { ApiResponse } from "@/types/common";

export type PeopleSource = "manual" | "ad";
export type PeopleAction = "list" | "view" | "create" | "update" | "delete";
export interface PeopleOrganization {
  id: number;
  parent_id: number | null;
  name: string;
  unit_type: string;
}
export interface PeopleJobTitle {
  id: number;
  job_title: string | null;
  is_active: boolean;
  deleted_at?: string | null;
}
export interface PeopleOutlet {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
  deleted_at?: string | null;
  organization_unit: PeopleOrganization | null;
}
export interface PeopleKanwil {
  id: number;
  name: string;
  code: string;
}
export interface People {
  id: number;
  name: string;
  nip: string | null;
  position: string | null;
  job_title_id: number;
  outlet_id: number;
  source: PeopleSource;
  is_active: boolean;
  job_title: PeopleJobTitle | null;
  outlet: PeopleOutlet | null;
}
export interface PeopleRequest {
  name: string;
  nip: string | null;
  position: string | null;
  job_title_id: number;
  outlet_id: number;
  is_active: boolean;
}
export interface PeopleListParams {
  page: number;
  perPage: number;
  search?: string;
}
export interface PeoplePagination {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}
export type PeopleListResponse = Omit<ApiResponse<People[]>, "pagination"> & {
  pagination: PeoplePagination;
};
export interface PeopleAttempt {
  operation: "create" | "update" | "delete";
  id?: number;
  payload: Partial<PeopleRequest>;
  message: string;
}
