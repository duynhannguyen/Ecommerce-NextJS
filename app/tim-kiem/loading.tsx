import GridSkeleton from "@/components/catalog/grid-skeleton";

export default function Loading() {
  return (
    <div role="status" className="py-4">
      <span className="sr-only">Đang tìm…</span>
      <div className="h-8 w-56 max-w-full rounded bg-muted motion-safe:animate-pulse" />
      <div className="mt-6">
        <GridSkeleton />
      </div>
    </div>
  );
}
