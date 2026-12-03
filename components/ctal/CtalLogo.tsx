import Image from "next/image";
import { CTAL_LOGO } from "@/lib/ctal/brand";

export function CtalLogo({ compact = false }: { compact?: boolean }) {
  const { src, alt, width, height } = CTAL_LOGO;
  return <Image src={src} alt={alt} width={width} height={height} unoptimized className={compact ? "h-auto w-20 sm:w-24" : "h-auto w-32 shrink-0 sm:w-48"} />;
}
