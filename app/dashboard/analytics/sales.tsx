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
import placeholderUser from "@/public/placeholder_user.jpg";
import { formatPrice } from "@/lib/format-price";

export default function Sales({ sales }: { sales: Sale[] }) {
  return (
    <Card className="p-6 mb-7">
      <CardTitle>New Sales</CardTitle>
      <CardDescription className="my-4">
        {" "}
        Here your recent sales{" "}
      </CardDescription>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Image</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.map((sale) => (
              <TableRow className="font-medium" key={sale.id}>
                <TableCell>
                  {sale.customer.image && sale.customer.name ? (
                    <div className=" flex  w-32 gap-2 items-center  ">
                      <Image
                        src={sale.customer.image}
                        width={25}
                        height={25}
                        alt={sale.customer.name}
                        className="rounded-full"
                      />
                      <p className="text-xs font-medium">
                        {sale.customer.name}
                      </p>
                    </div>
                  ) : (
                    <div className=" flex gap-2 items-center ">
                      <Image
                        src={placeholderUser}
                        width={25}
                        height={25}
                        alt="user not found"
                        className="rounded-full"
                      />
                      <p className="text-xs font-medium">Unregistered user</p>
                    </div>
                  )}
                </TableCell>
                <TableCell>{sale.title}</TableCell>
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
