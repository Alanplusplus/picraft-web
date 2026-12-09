import Image from "next/image";

import type { Scene } from "@/lib/scenes";

import { TrackedLink } from "./tracked-link";

/** `href` is the page of the maker in the language of the page it is shown on (default: the English page). */
export function SceneCard({ scene, href }: { scene: Scene; href?: string }) {
  const coverSrc = `/images/scenes/${scene.slug}.webp`;

  return (
    <TrackedLink
      href={href ?? `/create/${scene.slug}`}
      event="maker_select"
      eventParams={{ scene: scene.slug }}
      className="group card-link flex h-full flex-col overflow-hidden"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-ink-100">
        <Image
          src={coverSrc}
          alt={scene.name}
          width={600}
          height={450}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="h-full w-full object-cover transition group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
          {scene.badge}
        </span>
        <h3 className="mt-2 font-semibold text-ink-950 group-hover:text-brand-700">{scene.name}</h3>
      </div>
    </TrackedLink>
  );
}
