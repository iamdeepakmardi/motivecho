import Link from "next/link";
import { Radar } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 md:p-8 relative bg-neutral-50/60 dark:bg-neutral-950 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#262626_1px,transparent_1px)]">
      <Link
        href="/"
        className="absolute top-6 left-6 sm:top-8 sm:left-8 flex items-center gap-2.5 transition-opacity hover:opacity-80"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white shadow-xs border border-black/10">
          <Radar className="h-4 w-4" />
        </div>
        <span className="font-display text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          Motivecho
        </span>
      </Link>
      <div className="w-full max-w-md my-auto pt-16 sm:pt-0">{children}</div>
    </div>
  );
}

