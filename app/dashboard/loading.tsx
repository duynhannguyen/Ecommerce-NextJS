/** A title, a line under it and the rows of a list, like most pages here. */
const Loading = () => {
  return (
    <div role="status" className="space-y-4 rounded-tile border bg-card p-6">
      <span className="sr-only">Đang tải…</span>
      <div className="h-7 w-40 rounded bg-muted motion-safe:animate-pulse" />
      <div className="h-4 w-64 max-w-full rounded bg-muted motion-safe:animate-pulse" />
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 motion-safe:animate-pulse"
        >
          <div className="h-12 w-12 shrink-0 rounded-md bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
};

export default Loading;
