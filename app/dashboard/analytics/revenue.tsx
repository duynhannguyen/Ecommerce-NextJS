"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { monthlyChart, weeklyChart, type ChartItem } from "./chart-data";
import { Bar, BarChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatPrice } from "@/lib/format-price";

const PERIODS = [
  { value: "week", label: "7 ngày qua" },
  { value: "month", label: "4 tuần qua" },
];

export default function Revenue({
  chartItems,
  now,
}: {
  chartItems: ChartItem[];
  /** From the server, so that server and browser render the same totals. */
  now: Date;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filter = searchParams.get("filter") || "week";

  const activeChart = useMemo(() => {
    if (filter === "month") {
      return monthlyChart(chartItems, now);
    }
    return weeklyChart(chartItems, now);
  }, [chartItems, filter, now]);

  const activeRevenue = useMemo(() => {
    return formatPrice(
      activeChart.reduce((acc, item) => acc + item.revenue, 0)
    );
  }, [activeChart]);

  return (
    <Card className="h-full flex-1 shrink-0">
      <CardHeader>
        <CardTitle as="h2" className="tabular-nums">
          Doanh thu: {activeRevenue}
        </CardTitle>
        <CardDescription>Doanh thu gần đây của shop</CardDescription>
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map(({ value, label }) => {
            const chosen = (filter === "month") === (value === "month");
            return (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={chosen ? "primary" : "outline"}
                aria-pressed={chosen}
                onClick={() =>
                  router.push(`/dashboard/analytics/?filter=${value}`, {
                    scroll: false,
                  })
                }
              >
                {label}
              </Button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent className="h-96 max-sm:px-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={activeChart}>
            <Tooltip
              content={(props) => (
                <div>
                  {props.payload?.map((item) => (
                    <div
                      className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg"
                      key={item.payload.date}
                    >
                      <p className="tabular-nums">
                        Doanh thu: {formatPrice(+item.value!)}
                      </p>
                      <p>Thời gian: {item.payload.date}</p>
                    </div>
                  ))}
                </div>
              )}
            />
            <Bar dataKey="revenue" className="fill-chart-1" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
