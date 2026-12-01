import { execFileSync } from "node:child_process"
import { existsSync, writeFileSync } from "node:fs"
import { changelog } from "../../apps/web/lib/changelog"

type Entry = (typeof changelog)[number]

const TITLES: Record<string, string> = {
  added: "Added",
  changed: "Changed",
  fixed: "Fixed",
  removed: "Removed",
}

function run(cmd: string, args: string[], allowFail = false) {
  if (process.env.DRY_RUN === "1" && cmd === "gh") {
    console.log(`[dry run release.ts script] gh ${args.join(" ")}`)
    return ""
  }
  try {
    return execFileSync(cmd, args, { encoding: "utf8" }).trim()
  } catch (err) {
    if (allowFail) return null
    throw err
  }
}

const git = (...args: string[]) => run("git", args)!
const tagExists = (tag: string) =>
  run("git", ["rev-parse", "-q", "--verify", `refs/tags/${tag}`], true) !== null

const fingerprint = (entry: Entry) =>
  JSON.stringify([entry.date, entry.title, entry.changes])

async function loadOld(): Promise<Entry[]> {
  if (!process.env.OLD_CHANGELOG || !existsSync(process.env.OLD_CHANGELOG))
    return []
  try {
    return (await import(process.env.OLD_CHANGELOG)).changelog as Entry[]
  } catch {
    return []
  }
}

function buildNotes(entry: Entry, prevTag: string | null) {
  const range = prevTag
    ? `${prevTag}..${process.env.GITHUB_SHA!}`
    : process.env.GITHUB_SHA!
  const count = Number(git("rev-list", "--count", range))
  const commits = git("log", "--pretty=format:%h%x09%s%x09%an", range)
    .split("\n")
    .filter(Boolean)
    .slice(0, 100)
    .map((line) => {
      const [hash, subject, author] = line.split("\t")
      return `- \`${hash}\` ${subject} (${author})`
    })

  const sections = Object.entries(TITLES)
    .map(([type, heading]) => {
      const items = entry.changes.filter((change) => change.type === type)
      if (!items.length) return null
      return `### ${heading}\n${items.map((c) => `- ${c.text}`).join("\n")}`
    })
    .filter(Boolean)

  const header = `**${count} commit(s)**${prevTag ? ` since \`${prevTag}\`` : ""}${prevTag ? ` - [Compare changes](https://github.com/${process.env.GITHUB_REPOSITORY!}/compare/${encodeURIComponent(prevTag)}...${encodeURIComponent(entry.version)})` : ""}`
  const more = count > 100 ? `\n- ...and ${count - 100} more` : ""

  return {
    count,
    body: [
      `Released ${entry.date}`,
      ...sections,
      "---",
      `${header}\n\n${commits.join("\n")}${more}`,
    ].join("\n\n"),
  }
}

async function main() {
  const old = new Map((await loadOld()).map((e) => [e.version, e]))

  const targets = changelog.filter((entry) =>
    process.env.FORCE_VERSION?.trim()
      ? entry.version === process.env.FORCE_VERSION?.trim()
      : !old.has(entry.version) ||
        fingerprint(old.get(entry.version)!) !== fingerprint(entry)
  )
  if (process.env.FORCE_VERSION?.trim() && !targets.length) {
    throw new Error(
      `Version "${process.env.FORCE_VERSION?.trim()}" not found in the changelog`
    )
  }
  if (!targets.length) {
    console.log("No new or edited changelog entries.")
    return
  }

  for (const entry of [...targets].reverse()) {
    const index = changelog.indexOf(entry)
    const previous = changelog[index + 1]
    const prevTag =
      previous && tagExists(previous.version) ? previous.version : null

    const { body, count } = buildNotes(entry, prevTag)
    writeFileSync(`${process.env.RUNNER_TEMP ?? "/tmp"}/release-notes.md`, body)

    const tag = entry.version
    const title = entry.title ? `${tag} - ${entry.title}` : tag
    const prerelease = entry.parsed.stage !== undefined
    const exists = run("gh", ["release", "view", tag], true) !== null

    if (exists && !(process.env.DRY_RUN === "1")) {
      run("gh", [
        "api",
        "-X",
        "PATCH",
        `repos/${process.env.GITHUB_REPOSITORY!}/git/refs/tags/${encodeURIComponent(tag)}`,
        "-f",
        `sha=${process.env.GITHUB_SHA!}`,
        "-F",
        "force=true",
      ])
      run("gh", [
        "release",
        "edit",
        tag,
        "--title",
        title,
        "--notes-file",
        `${process.env.RUNNER_TEMP ?? "/tmp"}/release-notes.md`,
        `--prerelease=${prerelease}`,
      ])
      console.log(`Update release ${tag} (${count} commits)`)
    } else {
      run("gh", [
        "release",
        "create",
        tag,
        "--target",
        process.env.GITHUB_SHA!,
        "--title",
        title,
        "--notes-file",
        `${process.env.RUNNER_TEMP ?? "/tmp"}/release-notes.md`,
        ...(prerelease ? ["--prerelease"] : []),
      ])
      console.log(`Created release ${tag} (${count} commits)`)
    }
    if (process.env.DRY_RUN === "1") {
      console.log(`--- notes for ${tag} ---\n${body}\n`)
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
