import { Collection } from "@/components/collection";
import { collectionTitle } from "@/components/landing/tokens";
import { Loading } from "@/registry/components/loading";
import { Skeleton } from "@/registry/components/skeleton";

export function CollectionLoading({ title }: { title: "Blocks" | "Shaders" }) {
  const blocks = title === "Blocks";
  return (
    <Collection>
      <div className={`flex min-h-64 flex-wrap items-center justify-between gap-4 rounded-[2rem] px-6 py-8 sm:min-h-80 sm:rounded-[2.5rem] sm:p-11 lg:px-16 ${
        blocks ? "bg-[#ffdfeb] text-[#561332] dark:bg-[#40162b] dark:text-[#ffdfeb]" : "bg-[#130832] text-white"
      }`}>
        <h1 className={collectionTitle}>{title}</h1>
        <Loading contained variant="morph" size={72} aria-label={`Loading ${title.toLowerCase()}`} />
      </div>
      <div className="flex flex-col gap-6">
        <Skeleton className="h-10 w-2/3 max-w-lg rounded-full" />
        <div className={`grid gap-5 ${blocks ? "lg:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
          {Array.from({ length: blocks ? 2 : 3 }, (_, index) => (
            <div key={index} className="flex flex-col gap-4">
              <Skeleton className={`rounded-[1.75rem] ${blocks ? "aspect-[16/10]" : "aspect-[1.4]"}`} />
              <Skeleton variant="text" className="w-1/3" />
            </div>
          ))}
        </div>
      </div>
    </Collection>
  );
}

export function ViewerLoading() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface">
      <Loading variant="morph" contained size={72} aria-label="Loading preview" />
    </main>
  );
}
