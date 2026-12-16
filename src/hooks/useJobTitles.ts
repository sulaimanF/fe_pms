"use client";

import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { ColumnDef, OnChangeFn, PaginationState } from "@tanstack/react-table";
import { useSessionQuery } from "@/hooks/useAuth";
import { useAuthorization } from "@/hooks/useAuthorization";
import { ACCESS, assertAccess, isForbidden } from "@/lib/authorization";
import type { AccessRequirement } from "@/lib/authorization";
import { assertSession, requestInSession } from "@/lib/session";
import { sessionQueryKey } from "@/lib/queryClient";
import { isValidEntityId } from "@/lib/managementApi";
import { createJobTitle, deleteJobTitle, getJobTitle, getJobTitlesPage, updateJobTitle, validJobTitleListParams } from "@/services/jobTitle.services";
import type { ApiResponse } from "@/types/common";
import type { JobTitle, JobTitleListParams, JobTitleListResponse, JobTitleRequest } from "@/types/jobTitle";

export function useJobTitles(params: JobTitleListParams) {
  const session = useSessionQuery(), access = useAuthorization(ACCESS.jobTitleList);
  return useQuery<JobTitleListResponse>({
    ...session, queryKey: sessionQueryKey(session.id, "job-titles", "list", params),
    enabled: session.enabled && access.allowed && validJobTitleListParams(params),
    placeholderData: (previous, previousQuery) => {
      const error = previousQuery?.state.error;
      if (!session.enabled || !access.allowed || previousQuery?.queryKey[1] !== session.id ||
        isForbidden(error) || (axios.isAxiosError(error) && error.response?.status === 401)) return undefined;
      return previous;
    },
    queryFn: ({ signal }) => requestInSession(session.id, () => {
      assertAccess(session.id, ACCESS.jobTitleList);
      return getJobTitlesPage(params, signal);
    }),
  });
}

export function useJobTitleTable(columns: ColumnDef<JobTitle>[]) {
  const [search, setSearch] = useState("");
  const [state, setState] = useState({
    search: "",
    pagination: { pageIndex: 0, pageSize: 10 },
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      setState((previous) => previous.search === search.trim() ? previous : {
        search: search.trim(), pagination: { ...previous.pagination, pageIndex: 0 },
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useJobTitles({
    page: state.pagination.pageIndex + 1,
    perPage: state.pagination.pageSize,
    search: state.search || undefined,
  });
  // A deletion can remove the last row on the final page. Request the last valid
  // page after the fresh response settles; never repeat the mutation.
  useEffect(() => {
    if (!query.data || query.error || query.isFetching || query.isPlaceholderData ||
      state.pagination.pageIndex < query.data.pagination.last_page) return;
    const lastPage = query.data.pagination.last_page;
    const timer = setTimeout(() => setState((previous) => ({
      ...previous, pagination: { ...previous.pagination, pageIndex: lastPage - 1 },
    })), 0);
    return () => clearTimeout(timer);
  }, [query.data, query.error, query.isFetching, query.isPlaceholderData, state.pagination.pageIndex]);
  const setPagination: OnChangeFn<PaginationState> = (updater) => setState((previous) => {
    const next = typeof updater === "function" ? updater(previous.pagination) : updater;
    return { ...previous, pagination: {
      ...next, pageIndex: next.pageSize !== previous.pagination.pageSize ? 0 : next.pageIndex,
    } };
  });
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const table = useReactTable({
    data: rows, columns, getCoreRowModel: getCoreRowModel(), getRowId: (row) => String(row.id),
    manualPagination: true, manualSorting: true, manualFiltering: true,
    enableSorting: false, enableGlobalFilter: false, enableRowSelection: false,
    pageCount: query.data?.pagination.last_page ?? 1,
    rowCount: query.data?.pagination.total ?? 0,
    autoResetPageIndex: false,
    state: { pagination: state.pagination }, onPaginationChange: setPagination,
  });
  return { table, query, search, setSearch: (value: string) => setSearch(value.slice(0, 255)),
    searchPending: search.trim() !== state.search };
}
export function useJobTitle(id: number) {
  const session = useSessionQuery(), access = useAuthorization(ACCESS.jobTitleDetail);
  return useQuery({
    ...session, queryKey: sessionQueryKey(session.id, "job-titles", "detail", id),
    enabled: session.enabled && access.allowed && isValidEntityId(id),
    queryFn: ({ signal }) => requestInSession(session.id, () => {
      assertAccess(session.id, ACCESS.jobTitleDetail);
      return getJobTitle(id, signal);
    }),
  });
}
function useJobTitleMutation<I, T>(required: AccessRequirement, execute: (input: I) => Promise<ApiResponse<T>>) {
  const session = useSessionQuery(), client = useQueryClient(), busy = useRef(false);
  return useMutation({
    mutationKey: sessionQueryKey(session.id, "job-titles", "write"), meta: session.meta, retry: false, gcTime: 0,
    mutationFn: async (input: I) => {
      if (busy.current) throw new Error("Operasi sedang berlangsung.");
      busy.current = true;
      try {
        const response = await requestInSession(session.id, () => {
          assertAccess(session.id, required);
          return execute(input);
        });
        const affected = { queryKey: sessionQueryKey(session.id, "job-titles") };
        let synchronizationFailed = false;
        try {
          assertSession(session.id);
          await client.invalidateQueries({ ...affected, refetchType: "none" });
          assertSession(session.id);
          await client.refetchQueries({ ...affected, type: "active" }, { throwOnError: true });
        } catch {
          assertSession(session.id);
          synchronizationFailed = true;
        }
        return { response, synchronizationFailed };
      } finally { busy.current = false; }
    },
  });
}
export const useCreateJobTitle = () => useJobTitleMutation(ACCESS.jobTitleCreate, createJobTitle);
export const useUpdateJobTitle = (id: number) => useJobTitleMutation(
  ACCESS.jobTitleUpdate, (payload: Partial<JobTitleRequest>) => updateJobTitle(id, payload),
);
export const useDeleteJobTitle = () => useJobTitleMutation(ACCESS.jobTitleDelete, deleteJobTitle);
