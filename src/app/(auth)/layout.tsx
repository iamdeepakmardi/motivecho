import Link from "next/link";
import { Radar } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 md:p-8">
      <Link
        href="/"
        className="absolute top-8 left-8 flex items-center space-x-2"
      >
        <Radar className="h-5 w-5 text-primary" />
        <span className="font-semibold tracking-tight">Competitor Radar</span>
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
