"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Link from "next/link";
import { Button } from "../ui/button";
import { CouponPageProps } from "@/app/dashboard/coupon/page";
import {
  CircleCheck,
  CircleX,
  Globe,
  Infinity,
  MoreHorizontal,
  TicketX,
} from "lucide-react";
import { formatDateTime } from "@/lib/format-date";
import { formatDiscount } from "@/lib/format-discount-type";
import { formatNumber } from "@/lib/format-number";
import { toggleActiveCode } from "@/server/actions/toggle-active-code";
import { runWithToast } from "@/lib/run-with-toast";
import { deleteDiscountCode } from "@/server/actions/delete-code";

export default function CouponPage({
  expiredCode,
  unExpiredCode,
}: CouponPageProps) {
  const toggleDiscountCode = (id: string, status: boolean) =>
    runWithToast("Đang lưu...", () => toggleActiveCode({ id, status }));

  const HandleDeleteCode = (id: string) =>
    runWithToast("Đang xóa mã...", () => deleteDiscountCode({ id }));

  return (
    <div className=" flex flex-col gap-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle as="h1">Mã giảm giá</CardTitle>
            <Button asChild>
              <Link href={"/dashboard/coupon/create-coupon"}>
                Tạo mã mới
              </Link>
            </Button>
          </div>
          <CardDescription>Bật, tắt hoặc xóa mã của shop</CardDescription>
        </CardHeader>
        <CardContent className="max-sm:px-3">
          <Table label="Mã đang dùng được">
            {unExpiredCode.length === 0 && (
              <TableCaption>
                Chưa có mã nào <TicketX className="inline" />
              </TableCaption>
            )}
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">
                  <span className="sr-only">Đang bật</span>
                </TableHead>
                <TableHead className="w-[100px]">Mã</TableHead>
                <TableHead>Mức giảm</TableHead>
                <TableHead>Hết hạn</TableHead>
                <TableHead className="text-left">Lượt còn lại</TableHead>
                <TableHead className="text-left">Đơn đã dùng</TableHead>
                <TableHead className="text-left">Sản phẩm</TableHead>
                <TableHead className="text-left w-[50px] ">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {unExpiredCode.map((code) => (
                <TableRow key={code.discountCodeId}>
                  <TableCell className="font-medium">
                    {code.isActive ? (
                      <CircleCheck
                        aria-label="Đang bật"
                        className="text-success"
                        size={16}
                      />
                    ) : (
                      <CircleX
                        aria-label="Đang tắt"
                        className="text-destructive"
                        size={16}
                      />
                    )}
                  </TableCell>
                  <TableCell className="font-medium"> {code.code} </TableCell>
                  <TableCell>
                    {code.discountType && code.discountAmount
                      ? formatDiscount(code.discountType, code.discountAmount)
                      : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {code.expiresAt === null ? (
                      <Infinity aria-label="Không hết hạn" />
                    ) : (
                      formatDateTime(code.expiresAt)
                    )}
                  </TableCell>
                  <TableCell className="text-left">
                    {code.limit === null || code.uses === null ? (
                      <Infinity aria-label="Không giới hạn" />
                    ) : (
                      formatNumber(code.limit - code.uses)
                    )}
                  </TableCell>
                  <TableCell className="text-left">{code.uses}</TableCell>
                  <TableCell className="min-w-48 text-left">
                    {code.allProducts ? (
                      <Globe aria-label="Tất cả sản phẩm" />
                    ) : (
                      code.productTitle
                    )}
                  </TableCell>
                  <TableCell className="text-left w-[50px]">
                    {" "}
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className="h-8 w-8 p-0 max-sm:h-11 max-sm:w-11"
                          aria-label={`Thao tác cho mã ${code.code}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        {code.isActive ? (
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={() =>
                              toggleDiscountCode(
                                code.discountCodeId,
                                code.isActive as boolean
                              )
                            }
                          >
                            Tắt mã
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={() =>
                              toggleDiscountCode(
                                code.discountCodeId,
                                code.isActive as boolean
                              )
                            }
                          >
                            Bật mã
                          </DropdownMenuItem>
                        )}

                        <DropdownMenuItem
                          className="  dark:focus:bg-destructive focus:bg-destructive/50 cursor-pointer"
                          onClick={() =>
                            HandleDeleteCode(code.discountCodeId)
                          }
                        >
                          Xóa mã
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Mã đã hết hạn</CardTitle>
          <CardDescription>Mã quá hạn hoặc hết lượt dùng</CardDescription>
        </CardHeader>
        <CardContent className="max-sm:px-3">
          <Table label="Mã đã hết hạn">
            {expiredCode.length === 0 && (
              <TableCaption>
                Chưa có mã hết hạn <TicketX className="inline" />
              </TableCaption>
            )}
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">
                  <span className="sr-only">Đang bật</span>
                </TableHead>
                <TableHead className="w-[100px]">Mã</TableHead>
                <TableHead>Mức giảm</TableHead>
                <TableHead>Hết hạn</TableHead>
                <TableHead className="text-left">Lượt còn lại</TableHead>
                <TableHead className="text-left">Đơn đã dùng</TableHead>
                <TableHead className="text-left">Sản phẩm</TableHead>
                <TableHead className="text-left w-[50px]">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expiredCode.map((code) => (
                <TableRow key={code.discountCodeId}>
                  <TableCell className="font-medium">
                    {code.isActive &&
                    code.expiresAt !== null &&
                    code.expiresAt > new Date() ? (
                      <CircleCheck
                        aria-label="Đang bật"
                        className="text-muted-foreground"
                        size={16}
                      />
                    ) : (
                      <CircleX
                        aria-label="Không dùng được"
                        className="text-muted-foreground"
                        size={16}
                      />
                    )}
                  </TableCell>
                  <TableCell className="font-medium"> {code.code} </TableCell>
                  <TableCell>
                    {code.discountType && code.discountAmount
                      ? formatDiscount(code.discountType, code.discountAmount)
                      : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {code.expiresAt === null ? (
                      <Infinity aria-label="Không hết hạn" />
                    ) : (
                      formatDateTime(code.expiresAt)
                    )}
                  </TableCell>
                  <TableCell className="text-left">
                    {code.limit === null || code.uses === null ? (
                      <Infinity aria-label="Không giới hạn" />
                    ) : (
                      formatNumber(code.limit - code.uses)
                    )}
                  </TableCell>
                  <TableCell className="text-left">{code.uses}</TableCell>
                  <TableCell className="min-w-48 text-left">
                    {code.allProducts ? (
                      <Globe aria-label="Tất cả sản phẩm" />
                    ) : (
                      code.productTitle
                    )}
                  </TableCell>
                  <TableCell>
                    {code.uses === 0 && (
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            className="h-8 w-8 p-0 max-sm:h-11 max-sm:w-11"
                            aria-label={`Thao tác cho mã ${code.code}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem
                            onClick={() =>
                              HandleDeleteCode(code.discountCodeId)
                            }
                            className="dark:focus:bg-destructive focus:bg-destructive/50 cursor-pointer"
                          >
                            Xóa mã
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
