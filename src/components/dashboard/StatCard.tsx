import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  trend?: {
    value: string;
    positive: boolean;
  };
  description?: string;
  className?: string;
}

export function StatCard({
  title,
  value,
  icon,
  trend,
  description,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 shadow-xs hover:shadow-md transition-all dark:bg-neutral-900/50 dark:border-neutral-800",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">{title}</span>
        {icon && <div className="text-neutral-500 dark:text-neutral-400">{icon}</div>}
      </div>
      <div>
        <div className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          {value}
        </div>
        {(trend || description) && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 flex items-center gap-1.5 flex-wrap">
            {trend && (
              <span
                className={cn(
                  "font-medium inline-flex items-center",
                  trend.positive
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400",
                )}
              >
                {trend.value}
              </span>
            )}
            {description && <span>{description}</span>}
          </p>
        )}
      </div>
    </div>
  );
}
