"use client";

import Image from "next/image";
import { HangingOrnaments } from "@/components/season/hanging-ornaments";
import { useSeason } from "@/lib/playground";
import styles from "./hero-collage.module.css";

// Transparent studio renders. Keep the art outside the text flow at every size.
export function HeroCollage() {
  if (useSeason().active) return <HangingOrnaments />;
  return (
    <div aria-hidden="true" data-md-skip="" className={styles.scene}>
      {(["sun", "star", "spring", "heart", "bead"] as const).map((name) => (
        <Image
          key={name}
          alt=""
          src={`/landing/${name}.webp`}
          width={name === "bead" ? 180 : 660}
          height={name === "bead" ? 180 : 660}
          loading="eager"
          unoptimized
          className={styles[name]}
        />
      ))}
    </div>
  );
}
