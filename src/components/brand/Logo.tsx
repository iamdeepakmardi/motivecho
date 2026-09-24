import { Radar } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface LogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  iconClassName?: string;
  showWordmark?: boolean;
  wordmarkClassName?: string;
  href?: string;
}

const sizeConfig = {
  sm: {
    container: "h-7 w-7 rounded-lg",
    icon: "h-3.5 w-3.5",
    text: "text-sm",
  },
  md: {
    container: "h-8 w-8 rounded-lg",
    icon: "h-4 w-4",
    text: "text-lg",
  },
  lg: {
    container: "h-9 w-9 rounded-lg",
    icon: "h-5 w-5",
    text: "text-2xl",
  },
  xl: {
    container: "h-12 w-12 rounded-xl",
    icon: "h-6 w-6",
    text: "text-3xl",
  },
};

export function Logo({
  size = "md",
  className,
  iconClassName,
  showWordmark = true,
  wordmarkClassName,
  href,
}: LogoProps) {
  const config = sizeConfig[size];

  const content = (
    <div
      className={cn("inline-flex items-center gap-2.5 select-none", className)}
    >
      <div
        className={cn(
          "flex items-center justify-center bg-black text-white shadow-sm border border-black/10 shrink-0 transition-transform",
          config.container,
          href && "group-hover:scale-105",
        )}
      >
        <Radar
          className={cn("text-white shrink-0", config.icon, iconClassName)}
        />
      </div>
      {showWordmark && (
        <span
          className={cn(
            "font-display font-bold tracking-tight text-neutral-900",
            config.text,
            wordmarkClassName,
          )}
        >
          Motivecho
        </span>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="group inline-flex items-center">
        {content}
      </Link>
    );
  }

  return content;
}
