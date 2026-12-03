import {
  CountChip,
  formatDate,
  StageBadge,
  TYPE_META,
} from "@/components/home/changelog"
import {
  CHANGE_TYPE_ORDER,
  changelog,
  ChangelogEntry,
  formatVersion,
  groupChanges,
} from "@/lib/changelog"
import { ArrowRight, CalendarDays, ScrollText } from "lucide-react"
import { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Changelog - Clatter",
  description: "Release notes and updates for Clatter.",
}

export default function Page() {
  const latest = changelog[0]
  return (
    <main className="relative flex flex-col px-[15dvw] pb-32">
      <section className="my-[5dvh] flex flex-col items-center gap-4 rounded-full px-4 py-1.5 text-sm font-semibold">
        <span className="bg-background-1 flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold">
          <ScrollText size={16} />
          Changelog
        </span>
        <h1 className="text-7xl font-semibold">
          What's <span className="text-gradient font-bold">new</span>
        </h1>
        <p className="max-w-xl">
          Every update released in the brand new, overhauled version of Clatter!
        </p>
      </section>

      <ol className="before:bg-background-2 relative ml-2 flex flex-col gap-12 pl-10 before:absolute before:top-0 before:bottom-0 before:left-0 before:w-0.5 before:content-['']">
        {changelog.map((entry, i) => (
          <ReleaseCard key={entry.version} entry={entry} isLatest={i === 0} />
        ))}
      </ol>
    </main>
  )
}

function ReleaseCard({
  entry,
  isLatest,
}: {
  entry: ChangelogEntry & { parsed: (typeof changelog)[number]["parsed"] }
  isLatest: boolean
}) {
  const groups = groupChanges(entry)
  const preview = entry.changes.slice(0, 4)
  const remaining = entry.changes.length - preview.length
  return (
    <li className="relative">
      <span
        aria-hidden
        className="absolute top-9 -left-10 size-5 -translate-x-1/2 rounded-full border-4 bg-background"
      />
      <Link href={`/changelog/${entry.version}`} className="group block">
        <article
          data-active={isLatest}
          className="bg-backgro outline-gradient hover:outline-background-2 flex flex-col gap-5 rounded-xl p-7 outline-0 transition-all duration-100 ease-in hover:scale-[1.01] hover:outline-5"
        >
          <div className="flex flex-row flex-wrap items-center gap-3">
            <h2
              className={`text-4xl font-bold ${isLatest ? "text-gradient" : ""}`}
            >
              {formatVersion(entry.parsed)}
            </h2>
            <StageBadge version={entry.parsed} />
            {isLatest && (
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                style={{
                  background:
                    "linear-gradient(135deg, var(--primary), var(--secondary))",
                }}
              >
                New
              </span>
            )}
            <span className="ml-auto flex items-center gap-1.5 text-sm font-medium opacity-70">
              <CalendarDays size={14} />
              {formatDate(entry.date)}
            </span>
          </div>
          {entry.title && <p className="-mt-2 text-lg">{entry.title}</p>}
          <div className="flex flex-row flex-wrap gap-2">
            {CHANGE_TYPE_ORDER.map((type) => {
              const count = groups.find((g) => g.type === type)?.items.length
              return count ? (
                <CountChip key={type} type={type} count={count} />
              ) : null
            })}
          </div>
          <ul className="flex flex-col gap-2.5">
            {preview.map((change, index) => {
              const { Icon, badge } = TYPE_META[change.type]
              return (
                <li key={index} className="flex flex-row items-start gap-2">
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md ${badge}`}
                  >
                    <Icon size={12} />
                  </span>
                  <span>{change.text}</span>
                </li>
              )
            })}
          </ul>
          <div className="flex flex-row items-center gap-2 text-sm font-semibold">
            {remaining > 0
              ? `+${remaining} more ${remaining === 1 ? "change" : "changes"}`
              : "Read release notes"}
            <ArrowRight
              size={16}
              className="transition-transform group-hover:translate-x-1"
            />
          </div>
        </article>
      </Link>
    </li>
  )
}
