import {
  CountChip,
  formatDate,
  StageBadge,
  TYPE_META,
} from "@/components/home/changelog"
import {
  CHANGE_TYPE_ORDER,
  changelog,
  findReleaseIndex,
  formatVersion,
  groupChanges,
} from "@/lib/changelog"
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react"
import { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

type Props = { params: Promise<{ version: string }> }

export function generateStaticParams() {
  return changelog.map((entry) => ({ version: entry.version }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { version } = await params
  const entry = changelog[findReleaseIndex(version)]
  if (!entry) return { title: "Update not found - Clatter" }

  const title = `${formatVersion(entry.parsed)} - Changelog - Clatter`
  const counts = groupChanges(entry)
    .map((g) => `${g.items.length} ${g.type}`)
    .join(", ")
  const description = `${entry.title ?? `Release notes for Clatter ${formatVersion(entry.parsed)}`} - ${counts}.`

  return {
    title,
    description,
    alternates: { canonical: `/changelog/${entry.version}` },
    openGraph: {
      type: "article",
      siteName: "Clatter",
      title,
      description,
      url: `/changelog/${entry.version}`,
      publishedTime: `${entry.date}T00:00:00Z`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  }
}

export default async function Page({ params }: Props) {
  const { version } = await params
  const index = findReleaseIndex(version)
  if (index === -1) {
    notFound()
  }

  const entry = changelog[index]!
  const newer = changelog[index - 1]
  const older = changelog[index + 1]
  const groups = groupChanges(entry)

  return (
    <main className="relative px-[15dvw] pb-32">
      <Link
        href="/changelog"
        className="mt-12 inline-flex items-center gap-2 text-sm font-semibold opacity-70 transition-opacity hover:opacity-100"
      >
        <ArrowLeft size={16} />
        All updates
      </Link>

      <section className="flex flex-col gap-5 pt-10 pb-16">
        <div className="flex flex-row flex-wrap items-center gap-3">
          <StageBadge version={entry.parsed} />
          {index === 0 && (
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
          <span className="flex items-center gap-1.5 text-sm font-medium opacity-70">
            <CalendarDays size={14} />
            {formatDate(entry.date)}
          </span>
        </div>
        <h1 className="text-gradient w-fit text-7xl font-bold">
          {formatVersion(entry.parsed)}
        </h1>
        {entry.title && <p className="text-2xl font-semibold">{entry.title}</p>}
        <div className="flex flex-row flex-wrap gap-2">
          {CHANGE_TYPE_ORDER.map((type) => {
            const count = groups.find((g) => g.type === type)?.items.length
            return count ? (
              <CountChip key={type} type={type} count={count} />
            ) : null
          })}
        </div>
      </section>

      <div className="flex flex-col gap-6">
        {groups.map(({ type, items }) => {
          const { label, Icon, badge, dot } = TYPE_META[type]
          return (
            <section
              key={type}
              className="bg-background-0 flex flex-col gap-5 rounded-xl p-7 drop-shadow-lg"
            >
              <h2 className="flex items-center gap-3 text-2xl font-bold">
                <span
                  className={`flex size-8 items-center justify-center rounded-lg ${badge}`}
                >
                  <Icon size={18} />
                </span>
                {label}
                <span className="text-base font-semibold opacity-50">
                  {items.length}
                </span>
              </h2>
              <ul className="flex flex-col gap-3">
                {items.map((change, i) => (
                  <li key={i} className="flex flex-row items-start gap-3">
                    <span
                      className={`mt-2 size-1.5 shrink-0 rounded-full ${dot}`}
                    />
                    <span>{change.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      <nav className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {older ? (
          <Link
            href={`/changelog/${older.version}`}
            className="bg-background-0 hover:outline-background-2 group flex flex-col gap-1 rounded-xl p-5 outline-0 drop-shadow-lg transition-all duration-100 ease-in hover:scale-[1.02] hover:outline-5"
          >
            <span className="flex items-center gap-2 text-sm font-semibold opacity-70">
              <ArrowLeft
                size={14}
                className="transition-transform group-hover:-translate-x-1"
              />
              Previous
            </span>
            <span className="text-xl font-bold">
              {formatVersion(older.parsed)}
            </span>
            {older.title && <span className="text-sm">{older.title}</span>}
          </Link>
        ) : (
          <div />
        )}
        {newer && (
          <Link
            href={`/changelog/${newer.version}`}
            className="bg-background-0 hover:outline-background-2 group flex flex-col items-end gap-1 rounded-xl p-5 text-right outline-0 drop-shadow-lg transition-all duration-100 ease-in hover:scale-[1.02] hover:outline-5"
          >
            <span className="flex items-center gap-2 text-sm font-semibold opacity-70">
              Next
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
            <span className="text-xl font-bold">
              {formatVersion(newer.parsed)}
            </span>
            {newer.title && <span className="text-sm">{newer.title}</span>}
          </Link>
        )}
      </nav>
    </main>
  )
}
