import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HostedChangelogPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      entries: {
        where: { status: "published" },
        orderBy: { publishedAt: "desc" },
        take: 50,
      },
    },
  });

  if (!project) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <header className="mb-12 border-b pb-8">
        <h1 className="text-3xl font-bold tracking-tight">{project.name} Changelog</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Latest product updates, improvements, and fixes.
        </p>
      </header>

      {project.entries.length === 0 ? (
        <p className="text-neutral-500">No published updates yet.</p>
      ) : (
        <div className="space-y-10">
          {project.entries.map((entry) => (
            <article key={entry.id} className="border-b pb-8 last:border-b-0">
              <div className="mb-2 flex items-center gap-3 text-xs text-neutral-500">
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-medium uppercase tracking-wide text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                  {entry.category}
                </span>
                {entry.publishedAt && (
                  <time dateTime={entry.publishedAt.toISOString()}>
                    {entry.publishedAt.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                )}
              </div>
              <h2 className="text-xl font-semibold">{entry.title}</h2>
              <p className="mt-2 whitespace-pre-line text-neutral-600 dark:text-neutral-300">
                {entry.summary}
              </p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
