"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TotalOrders } from "@/lib/infer-type";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { weeklyChart } from "./weekly-chart";
import { Bar, BarChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatPrice } from "@/lib/format-price";
import { monthlyChart } from "./monthly-chart";

export default function Revenue({
  totalOrders,
}: {
  totalOrders: TotalOrders[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filter = searchParams.get("filter") || "week";

  const chartItems = useMemo(
    () =>
      totalOrders.map((order) => ({
        date: order.orders.created!,
        revenue: order.orders.total,
      })),
    [totalOrders]
  );

  const activeChart = useMemo(() => {
    if (filter === "month") {
      return monthlyChart(chartItems);
    }
    return weeklyChart(chartItems);
  }, [chartItems, filter]);

  const activeRevenue = useMemo(() => {
    return formatPrice(
      activeChart.reduce((acc, item) => acc + item.revenue, 0)
    );
  }, [activeChart]);

  return (
    <Card className="h-full flex-1 shrink-0">
      <CardHeader>
        <CardTitle className="tabular-nums">
          Your Revenue: {activeRevenue}
        </CardTitle>
        <CardDescription>Here is your recent revenue</CardDescription>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={filter !== "month"}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              filter !== "month"
                ? "bg-primary"
                : "bg-primary/40 hover:bg-primary/60"
            )}
            onClick={() =>
              router.push("/dashboard/analytics/?filter=week", {
                scroll: false,
              })
            }
          >
            This week
          </button>
          <button
            type="button"
            aria-pressed={filter === "month"}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              filter === "month"
                ? "bg-primary"
                : "bg-primary/40 hover:bg-primary/60"
            )}
            onClick={() =>
              router.push("/dashboard/analytics/?filter=month", {
                scroll: false,
              })
            }
          >
            This month
          </button>
        </div>
      </CardHeader>
      <CardContent className="h-96">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={activeChart}>
            <Tooltip
              content={(props) => (
                <div>
                  {props.payload?.map((item) => (
                    <div
                      className="rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground shadow-lg"
                      key={item.payload.date}
                    >
                      <p className="tabular-nums">
                        Revenue: {formatPrice(+item.value!)}
                      </p>
                      <p>Date: {item.payload.date}</p>
                    </div>
                  ))}
                </div>
              )}
            />
            <Bar dataKey="revenue" className="fill-primary" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
