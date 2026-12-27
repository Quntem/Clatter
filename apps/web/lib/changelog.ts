export type ChangeType = "added" | "changed" | "fixed" | "removed"

export type ChangelogEntry = {
  version: string
  date: string
  title?: string
  changes: {
    type: ChangeType
    text: string
  }[]
}

const entries: ChangelogEntry[] = [
  {
    version: "v1.0+0-b2",
    date: "2026-12-27",
    title: "Second beta build",
    changes: [
      { type: "added", text: "Desktop app with system tray support" },
      { type: "added", text: "Open channels in separate windows" },
      { type: "added", text: "Open documents in new tabs" },
      { type: "added", text: "Groups and group members" },
      { type: "added", text: "Link channels to groups" },
      { type: "added", text: "Status messages" },
      { type: "added", text: "Message editing" },
      { type: "added", text: "Save and pin messages" },
      { type: "added", text: "Image blocks and image URL sharing" },
      { type: "added", text: "Apps can now be used in multiple workspaces" },
      { type: "changed", text: "Improved account settings and empty pages" },
      { type: "fixed", text: "Desktop certificate errors are only ignored when explicitly configured" },
    ],
  },
  {
    version: "v1.0+0-b1",
    date: "2026-12-13",
    title: "First beta build",
    changes: [
      { type: "added", text: "Apps" },
      { type: "added", text: "Public API" },
      { type: "added", text: "Full screen view for meetings" },
      { type: "added", text: "Document permission management" },
      { type: "added", text: "App actions" },
      { type: "changed", text: "Client optimizations" },
      { type: "changed", text: "Threads now scroll to the newest reply" },
      { type: "fixed", text: "Document security fixes" },
      { type: "added", text: "Archiving channels" },
      { type: "added", text: "Sub-channels" },
      { type: "added", text: "AI Connector bot" },
      {
        type: "changed",
        text: "Sidebar now truncates channel names which are too long",
      },
      { type: "changed", text: "Page title is now truncated when necessary" },
      { type: "added", text: "Message blocks for bots" },
      { type: "added", text: "Notification center" },
    ],
  },
  {
    version: "v1.0+0-a3",
    date: "2026-12-06",
    title: "Third alpha build",
    changes: [
      { type: "added", text: "Dynamic page titles" },
      {
        type: "fixed",
        text: "Sidebar menu button animation no longer conflicts",
      },
      { type: "added", text: "User presence" },
      {
        type: "changed",
        text: "Directory now sorts in user presence, then alphabetical order",
      },
      { type: "added", text: "Icons for roles" },
      { type: "added", text: "Ads" },
      { type: "added", text: "Reactions" },
      { type: "added", text: "Notifications" },
      { type: "added", text: "Meetings" },
      {
        type: "changed",
        text: "Directory now anchors deactivated users at the bottom",
      },
      {
        type: "changed",
        text: "Directory now makes deactivated users more visually distinct",
      },
      {
        type: "changed",
        text: "Directory now highlights yourself",
      },
      {
        type: "changed",
        text: "Directory now seperates Online, Offline, and Deactivated users into sections",
      },
      {
        type: "added",
        text: "Partial mobile support",
      },
      {
        type: "changed",
        text: "Moderators can now delete other user's messages",
      },
      {
        type: "changed",
        text: "Multi-selecting messages can now be mass deleted",
      },
      {
        type: "added",
        text: "404 page",
      },
      {
        type: "added",
        text: "Typing indicators",
      },
      {
        type: "added",
        text: "Invitation links",
      },
      {
        type: "fixed",
        text: "Direct messages no longer need to be joined",
      },
      {
        type: "changed",
        text: "Default workspace icon is now colored based on the client palette",
      },
      {
        type: "fixed",
        text: "Non-members can no longer listen to private channel events",
      },
      {
        type: "fixed",
        text: "Private channel meetings can no longer be joined by non-members",
      },
      {
        type: "added",
        text: "Threading",
      },
      {
        type: "fixed",
        text: "Workspace invites can now only be accepted or rejected by the invited user",
      },
      {
        type: "fixed",
        text: "Managers can no longer deactivate owners or other managers",
      },
      {
        type: "fixed",
        text: "Messages with invalid content no longer cause an error or fake mentions",
      },
      {
        type: "fixed",
        text: "Invalid reactions can no longer crash a channel",
      },
      {
        type: "added",
        text: "Quntem palette",
      },
      {
        type: "added",
        text: "Markdown",
      },
      {
        type: "added",
        text: "Documents",
      },
      {
        type: "added",
        text: "Pinned channels",
      },
      {
        type: "changed",
        text: "Improved channel information dialog",
      },
    ],
  },
  {
    version: "v1.0+0-a2",
    date: "2026-11-29",
    title: "Second alpha build",
    changes: [
      { type: "added", text: "Changelog" },
      {
        type: "fixed",
        text: "Signing out and in with a different account no longer redirects you to the previous account's workspace",
      },
      { type: "changed", text: "Improved unauthorized error page" },
      { type: "added", text: "User mentioning" },
      { type: "added", text: "Debug mode" },
    ],
  },
  {
    version: "v1.0+0-a1",
    date: "2026-11-23",
    title: "Initial alpha build",
    changes: [
      { type: "added", text: "The brand new client, backend, everything" },
    ],
  },
]

export type Stage = "a" | "b" | "p"

export type ParsedVersion = {
  major: number
  minor: number
  hotfix?: number
  stage?: Stage
  stageNumber?: number
}

export function parseVersion(version: string): ParsedVersion {
  const match = /^v?(\d+)\.(\d+)(?:\+(\d+))?(?:-([abp])(\d+))?$/i.exec(
    version.trim()
  )
  if (!match) {
    throw new Error(
      `Invalid changelog version "${version}". Expected major.minor[+hotfix][-a|b|p<number>], e.g. "0.1", "0.1+2" or "0.1+0-a1".`
    )
  }
  const [, major, minor, hotfix, stage, stageNumber] = match
  return {
    major: Number(major),
    minor: Number(minor),
    hotfix: hotfix === undefined ? undefined : Number(hotfix),
    stage: stage ? (stage.toLowerCase() as Stage) : undefined,
    stageNumber: stageNumber === undefined ? undefined : Number(stageNumber),
  }
}

export function formatVersion(version: ParsedVersion): string {
  return (
    `v${version.major}.${version.minor}` +
    (version.hotfix === undefined ? "" : `+${version.hotfix}`) +
    (version.stage ? `-${version.stage}${version.stageNumber}` : "")
  )
}

const stageRank = (version: ParsedVersion) =>
  version.stage === "a"
    ? 0
    : version.stage === "b"
      ? 1
      : version.stage === "p"
        ? 2
        : 3

export function compareVersions(a: ParsedVersion, b: ParsedVersion): number {
  return (
    a.major - b.major ||
    a.minor - b.minor ||
    (a.hotfix ?? 0) - (b.hotfix ?? 0) ||
    stageRank(a) - stageRank(b) ||
    (a.stageNumber ?? 0) - (b.stageNumber ?? 0)
  )
}

export const changelog = entries
  .map((entry) => ({ ...entry, parsed: parseVersion(entry.version) }))
  .sort((a, b) => compareVersions(b.parsed, a.parsed))

export const CHANGE_TYPE_ORDER: ChangeType[] = [
  "added",
  "changed",
  "fixed",
  "removed",
]

export function stageLabel(stage?: Stage) {
  return stage === "a"
    ? "Alpha"
    : stage === "b"
      ? "Beta"
      : stage === "p"
        ? "Pre-release"
        : undefined
}

export function groupChanges(entry: ChangelogEntry) {
  return CHANGE_TYPE_ORDER.map((type) => ({
    type,
    items: entry.changes.filter((c) => c.type === type),
  })).filter((g) => g.items.length > 0)
}

const normalizeVersion = (v: string) => v.trim().toLowerCase().replace(/^v/, "")

export function findReleaseIndex(slug: string) {
  let v = slug
  try {
    v = decodeURIComponent(slug)
  } catch {}
  v = normalizeVersion(v.replace(/ /g, "+"))
  return changelog.findIndex((e) => normalizeVersion(e.version) === v)
}
