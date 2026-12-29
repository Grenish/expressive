import { ArrowUpRightIcon } from "@phosphor-icons/react/ssr";
import { BlockStack } from "@/components/collection";
import { MenuLink } from "@/components/menu-link";
import { MeshGradient } from "@/registry/components/shaders/mesh-gradient";
import { Shape } from "@/registry/components/shape";

function Shortcut({ href, title, children, colors }: { href: string; title: string; children: React.ReactNode; colors: string }) {
  return (
    <MenuLink href={href} className={`focus-ring group relative isolate flex min-h-24 items-center justify-between overflow-hidden rounded-[1.5rem] px-5 sm:aspect-[1.7] sm:items-end sm:pb-4 ${colors}`}>
      {children}
      <span className="font-display text-lg font-bold tracking-tight md:text-2xl">{title}</span>
      <ArrowUpRightIcon aria-hidden weight="bold" className="size-5 motion-safe:transition-transform motion-safe:spring-spatial-fast motion-safe:group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:mb-1" />
    </MenuLink>
  );
}

export function Shortcuts() {
  return (
    <nav aria-label="Explore Expressive" className="grid gap-3 sm:grid-cols-3 sm:gap-4" data-md-skip="" data-pagefind-ignore="all">
      <Shortcut href="/docs/components/button" title="Components" colors="bg-[#ccf5e6] text-[#004e3c]">
        <div aria-hidden className="absolute end-16 top-1/2 flex h-[58%] -translate-y-1/2 justify-center sm:inset-x-0 sm:top-[9%] sm:h-[54%] sm:translate-y-0">
          <Shape name="flower" className="absolute h-full w-auto -translate-x-[24%] -rotate-12 text-[#69daba] motion-safe:transition-transform motion-safe:spring-spatial-fast motion-safe:group-hover:-translate-x-[38%]" />
          <Shape name="flower" className="h-full w-auto text-[#13b68b]" />
          <Shape name="flower" className="absolute h-full w-auto translate-x-[24%] rotate-12 text-[#006653] motion-safe:transition-transform motion-safe:spring-spatial-fast motion-safe:group-hover:translate-x-[38%]" />
        </div>
      </Shortcut>
      <Shortcut href="/blocks" title="Blocks" colors="bg-[#ffdfeb] text-[#72143e]">
        <BlockStack className="absolute end-14 top-[16%] h-[68%] motion-safe:transition-transform motion-safe:spring-spatial-fast motion-safe:group-hover:-rotate-3 sm:inset-x-0 sm:top-[8%] sm:mx-auto sm:h-[55%]" />
      </Shortcut>
      <Shortcut href="/shaders" title="Shaders" colors="bg-[#4017a2] text-white">
        <MeshGradient background="#4017a2" colors={["#ff6233", "#cf136e", "#5521ed", "#1c30cb", "#fb3887"]} grain={0.24} className="absolute inset-0 -z-10 size-full" />
        <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-black/45 to-transparent" />
      </Shortcut>
    </nav>
  );
}
