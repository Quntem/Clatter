import { formatDate } from "@/components/home/changelog"
import {
  ChangelogEntry,
  formatVersion,
  groupChanges,
  ParsedVersion,
  stageLabel,
} from "./changelog"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

{
  /* TODO: change this from thingy to whatever its actually called idk bro */
}
const THINGY_COLORS = {
  added: {
    fg: "#4ade80",
    bg: "rgba(34,197,94,0.16)",
  },
  changed: {
    fg: "#60a5fa",
    bg: "rgba(59,130,246,0.16)",
  },
  fixed: {
    fg: "#fbbf24",
    bg: "rgba(245,158,11,0.16)",
  },
  removed: {
    fg: "#f87171",
    bg: "rgba(239,68,68,0.16)",
  },
} as const

async function loadGoogleFont(family: string, weight: number, text: string) {
  try {
    const css = await (
      await fetch(
        `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`
      )
    ).text()
    const url = css.match(
      /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/
    )?.[1]
    if (!url) return null
    return await (await fetch(url)).arrayBuffer()
  } catch {
    return null
  }
}

export async function renderChangelogOg(
  entry: ChangelogEntry & { parsed: ParsedVersion },
  isLatest: boolean
) {
  const version = formatVersion(entry.parsed)
  const stage = stageLabel(entry.parsed.stage)
  const stageText = stage ? `${stage} ${entry.parsed.stageNumber}` : null
  const date = formatDate(entry.date)
  const groups = groupChanges(entry)
  const title = entry.title ?? `Release notes for ${version}`

  const logo = await readFile(
    join(process.cwd(), "public/home/icon/regular_64x64.png")
  )
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`

  const fontText = `${version}${stageText ?? ""}${date}${title}Clatter Changelog Latest Added Changed Fixed Removed 0123456789+~!-/.`
  const [semi, extra] = await Promise.all([
    loadGoogleFont("Figtree", 600, fontText),
    loadGoogleFont("Figtree", 800, fontText),
  ])
  const fonts = [
    semi && {
      name: "Figtree",
      data: semi,
      weight: 600 as const,
      style: "normal" as const,
    },
    extra && {
      name: "Figtree",
      data: extra,
      weight: 800 as const,
      style: "normal" as const,
    },
  ].filter(Boolean) as NonNullable<
    ConstructorParameters<typeof ImageResponse>[1]
  >["fonts"]

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "64px 72px",
        color: "white",
        fontFamily: "Figtree, sans-serif",
        backgroundColor: "#0b0b10",
        backgroundImage: `radial-gradient(circle at 92% 8%, rgba(241,78,154,0.10), rgba(241,78,154,0) 46%), radial-gradient(circle at 4% 100%, rgba(71,185,242,0.10), rgba(71,185,242,0) 50%)`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <img src={logoSrc} width={52} height={52} alt="" />
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>
            Clatter
          </div>
          <div
            style={{
              display: "flex",
              width: 2,
              height: 30,
              background: "rgba(255,255,255,0.25)",
            }}
          />
          <div
            style={{
              display: "flex",
              fontSize: 30,
              fontWeight: 600,
              opacity: 0.65,
            }}
          >
            Changelog
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {isLatest && (
            <div
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: 999999999999999999999999999999999999,
                fontSize: 24,
                fontWeight: 800,
                backgroundImage: `linear-gradient(135deg, #47b9f2, #f14e9a)`,
              }}
            >
              Latest
            </div>
          )}
          {stageText && (
            <div
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: 999999999999999999999999999999,
                fontSize: 24,
                fontWeight: 600,
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.18)",
              }}
            >
              {stageText}
            </div>
          )}
        </div>
      </div>

      <div
        style={{ display: "flex", flexDirection: "column", marginTop: "32px" }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 168,
            fontWeight: 800,
            backgroundImage: `linear-gradient(135deg, #47b9f2, #f14e9a)`,
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {version}
        </div>
        <div style={{ display: "flex", fontSize: 50, fontWeight: 600 }}>
          {title}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: "auto",
        }}
      >
        <div style={{ display: "flex", gap: 14 }}>
          {groups.map(({ type, items }) => {
            const thingy = THINGY_COLORS[type]
            return (
              <div
                key={type}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 22px",
                  borderRadius: 999999999999,
                  fontSize: 28,
                  fontWeight: 800,
                  color: thingy.fg,
                  background: thingy.bg,
                  border: `1px solid ${thingy.fg}44`,
                }}
              >
                {items.length}
                <span
                  style={{ display: "flex", fontWeight: 600, opacity: 0.9 }}
                >
                  {type[0]!.toUpperCase() + type.slice(1)}
                </span>
              </div>
            )
          })}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 28,
            fontWeight: 600,
            opacity: 0.6,
          }}
        >
          {date}
        </div>
      </div>
    </div>,
    {
      ...{ width: 1200, height: 630 },
      fonts: fonts?.length ? fonts : undefined,
    }
  )
}
