import Image from "next/image";
import { ASG_LOGO } from "@/lib/backoffice/asg-brand";

export function AsgLogo() {
  const { src, alt, width, height } = ASG_LOGO;
  return <Image src={src} alt={alt} width={width} height={height} unoptimized className="h-auto w-32 shrink-0 sm:w-44" />;
}
