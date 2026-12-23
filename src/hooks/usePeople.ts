"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type {
  ColumnDef,
  OnChangeFn,
  PaginationState,
} from "@tanstack/react-table";
import { useAuthorization } from "@/hooks/useAuthorization";
import { ACCESS } from "@/lib/authorization";
import type { AccessRequirement } from "@/lib/authorization";
import { useSessionQuery } from "@/hooks/useAuth";
import { assertSession, requestInSession } from "@/lib/session";
import { sessionQueryKey } from "@/lib/queryClient";
import { isValidEntityId } from "@/lib/managementApi";
import {
  assertPeopleAccess,
  canPeople,
  hasPeopleRole,
  nextPeopleRoleExpiry,
  peopleReadRejected,
} from "@/lib/people";
import {
  createPeople,
  deletePeople,
  getPeople,
  getPeopleById,
  getPeopleJobTitles,
  getPeopleKanwil,
  getPeopleOutlets,
  updatePeople,
  validPeopleParams,
} from "@/services/people.services";
import type {
  People,
  PeopleListParams,
  PeopleListResponse,
  PeopleRequest,
} from "@/types/people";

export function usePeopleAccess(required: AccessRequirement = ACCESS.peopleList) {
  const access = useAuthorization(required);
  const [tick, refresh] = useReducer((value: number) => value + 1, 0);
  const expiresAt = access.allowed ? nextPeopleRoleExpiry() : Infinity;
  useEffect(() => {
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return;
    const timer = setTimeout(
      refresh,
      Math.min(expiresAt - Date.now() + 1, 2_147_483_647),
    );
    return () => clearTimeout(timer);
  }, [expiresAt, tick]);
  return {
    ...access,
    allowed: access.allowed && hasPeopleRole(required),
    can: canPeople,
  };
}
export function usePeople(params: PeopleListParams) {
  const session = useSessionQuery(),
    access = usePeopleAccess(ACCESS.peopleList);
  return useQuery<PeopleListResponse>({
    ...session,
    queryKey: sessionQueryKey(session.id, "people", "list", params),
    enabled: session.enabled && access.allowed && validPeopleParams(params),
    placeholderData: (previous, previousQuery) => {
      if (
        !session.enabled ||
        !access.allowed ||
        previousQuery?.queryKey[1] !== session.id ||
        peopleReadRejected(previousQuery?.state.error)
      )
        return undefined;
      return previous;
    },
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertPeopleAccess(session.id, ACCESS.peopleList);
        return getPeople(params, signal);
      }),
  });
}
export function usePeopleDetail(id: number) {
  const session = useSessionQuery(),
    access = usePeopleAccess(ACCESS.peopleDetail);
  return useQuery({
    ...session,
    queryKey: sessionQueryKey(session.id, "people", "detail", id),
    enabled: session.enabled && access.allowed && isValidEntityId(id),
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertPeopleAccess(session.id, ACCESS.peopleDetail);
        return getPeopleById(id, signal);
      }),
  });
}
export function usePeopleLookups(enabled = true) {
  const session = useSessionQuery(),
    access = usePeopleAccess(ACCESS.peopleList);
  const ready = session.enabled && access.allowed && enabled;
  const titles = useQuery({
    ...session,
    queryKey: sessionQueryKey(session.id, "people", "lookup", "job-titles"),
    enabled: ready,
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertPeopleAccess(session.id, ACCESS.peopleList);
        return getPeopleJobTitles(signal);
      }),
  });
  const outlets = useQuery({
    ...session,
    queryKey: sessionQueryKey(session.id, "people", "lookup", "outlets"),
    enabled: ready,
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertPeopleAccess(session.id, ACCESS.peopleList);
        return getPeopleOutlets(signal);
      }),
  });
  return { titles, outlets, allowed: access.allowed };
}
export function usePeopleKanwil(enabled = true) {
  const session = useSessionQuery(),
    access = usePeopleAccess(ACCESS.peopleList);
  return useQuery({
    ...session,
    queryKey: sessionQueryKey(session.id, "people", "lookup", "kanwil"),
    enabled: session.enabled && access.allowed && enabled,
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertPeopleAccess(session.id, ACCESS.peopleList);
        return getPeopleKanwil(signal);
      }),
  });
}
export function usePeopleTable(columns: ColumnDef<People>[]) {
  const [search, setSearch] = useState("");
  const [state, setState] = useState({
    search: "",
    pagination: { pageIndex: 0, pageSize: 10 },
  });
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setState((previous) =>
          previous.search === search.trim()
            ? previous
            : {
                search: search.trim(),
                pagination: { ...previous.pagination, pageIndex: 0 },
              },
        ),
      300,
    );
    return () => clearTimeout(timer);
  }, [search]);
  const query = usePeople({
    page: state.pagination.pageIndex + 1,
    perPage: state.pagination.pageSize,
    search: state.search || undefined,
  });
  useEffect(() => {
    if (
      !query.data ||
      query.error ||
      query.isFetching ||
      query.isPlaceholderData ||
      state.pagination.pageIndex < query.data.pagination.last_page
    )
      return;
    const lastPage = query.data.pagination.last_page;
    const timer = setTimeout(
      () =>
        setState((previous) => ({
          ...previous,
          pagination: { ...previous.pagination, pageIndex: lastPage - 1 },
        })),
      0,
    );
    return () => clearTimeout(timer);
  }, [
    query.data,
    query.error,
    query.isFetching,
    query.isPlaceholderData,
    state.pagination.pageIndex,
  ]);
  const setPagination: OnChangeFn<PaginationState> = (updater) =>
    setState((previous) => {
      const next =
        typeof updater === "function" ? updater(previous.pagination) : updater;
      return {
        ...previous,
        pagination: {
          ...next,
          pageIndex:
            next.pageSize !== previous.pagination.pageSize ? 0 : next.pageIndex,
        },
      };
    });
  const rows = useMemo(() => query.data?.data ?? [], [query.data]);
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
    enableGlobalFilter: false,
    enableSorting: false,
    enableRowSelection: false,
    autoResetPageIndex: false,
    pageCount: query.data?.pagination.last_page ?? 1,
    rowCount: query.data?.pagination.total ?? 0,
    state: { pagination: state.pagination },
    onPaginationChange: setPagination,
  });
  return {
    table,
    query,
    search,
    setSearch: (value: string) => setSearch(value.slice(0, 150)),
    searchPending: search.trim() !== state.search,
  };
}
function usePeopleMutation<I>(
  required: AccessRequirement,
  action: "create" | "update" | "delete",
  execute: (input: I) => ReturnType<typeof createPeople>,
) {
  const session = useSessionQuery(),
    client = useQueryClient(),
    busy = useRef(false);
  return useMutation({
    mutationKey: sessionQueryKey(session.id, "people", "write", action),
    meta: session.meta,
    retry: false,
    gcTime: 0,
    mutationFn: async (input: I) => {
      if (busy.current) throw new Error("Operasi sedang berlangsung.");
      busy.current = true;
      try {
        const response = await requestInSession(session.id, () => {
          assertPeopleAccess(session.id, required);
          return execute(input);
        });
        const id =
          response.data?.id ?? (typeof input === "number" ? input : undefined);
        const lists = {
          queryKey: sessionQueryKey(session.id, "people", "list"),
        };
        const detail = {
          queryKey: sessionQueryKey(session.id, "people", "detail", id),
          exact: true,
        };
        let synchronizationFailed = false;
        try {
          assertSession(session.id);
          await client.invalidateQueries({ ...lists, refetchType: "none" });
          assertSession(session.id);
          if (isValidEntityId(id)) {
            if (action === "delete") client.removeQueries(detail);
            else
              await client.invalidateQueries({
                ...detail,
                refetchType: "none",
              });
          }
          assertSession(session.id);
          await client.refetchQueries(
            { ...lists, type: "active" },
            { throwOnError: true },
          );
          assertSession(session.id);
          if (action !== "delete" && isValidEntityId(id))
            await client.refetchQueries(
              { ...detail, type: "active" },
              { throwOnError: true },
            );
        } catch {
          assertSession(session.id);
          synchronizationFailed = true;
        }
        return { response, synchronizationFailed };
      } finally {
        busy.current = false;
      }
    },
  });
}
export const useCreatePeople = () =>
  usePeopleMutation(ACCESS.peopleCreate, "create", createPeople);
export const useUpdatePeople = (id: number) =>
  usePeopleMutation(ACCESS.peopleUpdate, "update", (payload: Partial<PeopleRequest>) =>
    updatePeople(id, payload),
  );
export const useDeletePeople = () =>
  usePeopleMutation(ACCESS.peopleDelete, "delete", deletePeople);
