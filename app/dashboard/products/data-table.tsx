"use client";

import {
  ColumnDef,
  ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  PaginationState,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
}

export function DataTable<TData extends { id: number }, TValue>({
  columns,
  data,
}: DataTableProps<TData, TValue>) {
  const [columnFilters, setcolumnFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 6,
  });

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnFiltersChange: setcolumnFilters,
    onPaginationChange: setPagination,
    getRowId: (row) => String(row.id),
    // A saved stock number brings new data: stay on the same page.
    autoResetPageIndex: false,
    state: {
      sorting,
      columnFilters,
      pagination,
    },
  });

  // Rows can leave the last page: go back to a page that exists.
  const lastPage = Math.max(table.getPageCount() - 1, 0);
  useEffect(() => {
    if (pagination.pageIndex > lastPage) {
      setPagination((value) => ({ ...value, pageIndex: lastPage }));
    }
  }, [lastPage, pagination.pageIndex]);

  return (
      <Card>
        <CardHeader>
          <CardTitle as="h1">Sản phẩm của bạn</CardTitle>
          <CardDescription>
            Sửa, ẩn, xóa sản phẩm và cập nhật tồn kho. Số còn bán được, không tính
            hàng đang giữ.
          </CardDescription>
        </CardHeader>
        <CardContent className="max-sm:px-3">
          <div>
            <div>
              <Input
                placeholder="Tìm theo tên"
                aria-label="Tìm sản phẩm theo tên"
                value={
                  (table.getColumn("title")?.getFilterValue() as string) ?? ""
                }
                onChange={(e) => {
                  table.getColumn("title")?.setFilterValue(e.target.value);
                  table.setPageIndex(0);
                }}
              />
            </div>
            <Table label="Danh sách sản phẩm">
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      return (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      Không có sản phẩm nào.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="flex flex-wrap items-center justify-end gap-4 pt-4">
              <Button
                variant={"outline"}
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
              >
                <ChevronLeftIcon className="w-4 h-4" />
                <span>Trang trước</span>
              </Button>
              <Button
                variant={"outline"}
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
              >
                <span>Trang sau</span>
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
  );
}
