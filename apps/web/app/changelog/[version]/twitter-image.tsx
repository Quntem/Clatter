import { changelog, findReleaseIndex } from "@/lib/changelog"
import { renderChangelogOg } from "@/lib/changelog-og"
import { notFound } from "next/navigation"

export default async function Image({
  params,
}: {
  params: Promise<{ version: string }>
}) {
  const { version } = await params
  const index = findReleaseIndex(version)
  if (index === -1) {
    notFound()
  }
  return renderChangelogOg(changelog[index]!, index === 0)
}
