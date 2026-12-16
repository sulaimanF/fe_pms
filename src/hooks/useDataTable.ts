"use client";

import * as React from "react";

import {
  ColumnDef,
  SortingState,
  VisibilityState,
  PaginationState,
  RowSelectionState,
  ColumnFiltersState,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table";

interface UseDataTableProps<TData> {
  data: TData[];
  columns: ColumnDef<TData>[];

  initialPageSize?: number;
}

export function useDataTable<TData>({
  data,
  columns,
  initialPageSize = 10,
}: UseDataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );

  const [globalFilter, setGlobalFilter] = React.useState("");

  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  });

  // Establish the default order before filtering/pagination, without mutating query data.
  // Explicit column sorting still takes precedence through getSortedRowModel.
  const orderedData = React.useMemo(
    () =>
      [...data].sort((left, right) => {
        const leftId =
          left && typeof left === "object" && "id" in left
            ? left.id
            : undefined;
        const rightId =
          right && typeof right === "object" && "id" in right
            ? right.id
            : undefined;

        if (typeof leftId === "number" && typeof rightId === "number")
          return leftId - rightId;
        if (
          (typeof leftId === "string" || typeof leftId === "number") &&
          (typeof rightId === "string" || typeof rightId === "number")
        )
          return String(leftId).localeCompare(String(rightId), "en", {
            numeric: true,
          });
        return 0;
      }),
    [data],
  );

  const table = useReactTable({
    data: orderedData,
    columns,

    state: {
      sorting,
      columnFilters,
      globalFilter,
      rowSelection,
      columnVisibility,
      pagination,
    },

    onSortingChange: setSorting,

    onColumnFiltersChange: setColumnFilters,

    onGlobalFilterChange: setGlobalFilter,

    onRowSelectionChange: setRowSelection,

    onColumnVisibilityChange: setColumnVisibility,

    onPaginationChange: setPagination,

    getCoreRowModel: getCoreRowModel(),

    getSortedRowModel: getSortedRowModel(),

    getFilteredRowModel: getFilteredRowModel(),

    getPaginationRowModel: getPaginationRowModel(),

    enableRowSelection: true,
  });

  return {
    table,

    sorting,
    setSorting,

    columnFilters,
    setColumnFilters,

    globalFilter,
    setGlobalFilter,

    rowSelection,
    setRowSelection,

    columnVisibility,
    setColumnVisibility,

    pagination,
    setPagination,
  };
}
