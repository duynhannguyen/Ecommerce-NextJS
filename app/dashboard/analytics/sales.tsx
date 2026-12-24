import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHeader,
  TableRow,
  TableHead,
} from "@/components/ui/table";
import type { Sale } from "@/server/orders/revenue";
import Image from "next/image";
import { UserAvatar } from "@/components/user-avatar";
import { formatPrice } from "@/lib/format-price";

export default function Sales({ sales }: { sales: Sale[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Đơn mới bán</CardTitle>
        <CardDescription>Các món vừa bán gần đây</CardDescription>
      </CardHeader>
      <CardContent className="max-sm:px-3">
        <Table label="Đơn mới bán">
          <TableHeader>
            <TableRow>
              <TableHead>Khách hàng</TableHead>
              <TableHead>Món</TableHead>
              <TableHead>Giá</TableHead>
              <TableHead>Số lượng</TableHead>
              <TableHead>Ảnh</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.map((sale) => (
              <TableRow className="font-medium" key={sale.id}>
                <TableCell>
                  <div className="flex w-32 items-center gap-2">
                    <UserAvatar
                      src={sale.customer.image}
                      name={sale.customer.name}
                      className="h-6 w-6 text-xs"
                    />
                    <p className="text-xs font-medium">{sale.customer.name}</p>
                  </div>
                </TableCell>
                <TableCell className="min-w-40">{sale.title}</TableCell>
                <TableCell>
                  {sale.unitPrice === null
                    ? "Không lưu giá"
                    : formatPrice(sale.unitPrice)}
                </TableCell>
                <TableCell>{sale.quantity}</TableCell>
                <TableCell>
                  {sale.image && (
                    <Image
                      src={sale.image}
                      width={48}
                      height={48}
                      alt={sale.title}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
