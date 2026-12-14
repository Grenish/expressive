import { Loading } from "@/registry/components/loading";
import { Skeleton } from "@/registry/components/skeleton";

export default function DocsLoading() {
  return (
    <div className="flex min-h-[70dvh] flex-col gap-8">
      <div className="flex items-center justify-between gap-6 rounded-[1.75rem] bg-on-surface/4 p-5 sm:rounded-[2.25rem] sm:p-9">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <Skeleton className="h-4 w-1/3 max-w-32" />
          <Skeleton className="h-10 w-3/4 max-w-96 sm:h-16" />
          <Skeleton variant="text" lines={2} className="max-w-lg" />
        </div>
        <Loading variant="morph" size={64} aria-label="Loading documentation" />
      </div>
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton variant="text" lines={3} />
        </div>
        <Skeleton variant="text" lines={5} className="hidden xl:flex" />
      </div>
    </div>
  );
}
