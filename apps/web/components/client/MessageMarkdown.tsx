"use client"

import { cn } from "@workspace/ui/lib/utils"
import { useMemo } from "react"
import Markdown, { type Components, defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"

const urlTransform = (url: string) =>
  url.startsWith("mention:") ? url : defaultUrlTransform(url)

export function MessageMarkdown({
  text,
  mentions,
  viewerId,
  memberNames,
  renderAllMentions = false,
}: {
  text: string
  mentions?: string[]
  viewerId?: string
  memberNames: Map<string, string>
  renderAllMentions?: boolean
}) {
  const source = endBlocks(
    text.replace(/<@([0-9a-fA-F-]{36})>/g, (token, id: string) =>
      mentions?.includes(id) || renderAllMentions
        ? `[@](mention:${id})`
        : token
    )
  )

  const components = useMemo<Components>(
    () => ({
      p: ({ children }) => (
        <p className="whitespace-pre-wrap not-first:mt-2">{children}</p>
      ),
      h1: ({ children }) => (
        <h1 className="text-2xl font-bold not-first:mt-3">{children}</h1>
      ),
      h2: ({ children }) => (
        <h2 className="text-xl font-bold not-first:mt-3">{children}</h2>
      ),
      h3: ({ children }) => (
        <h3 className="text-lg font-semibold not-first:mt-3">{children}</h3>
      ),
      h4: ({ children }) => (
        <h4 className="text-base font-semibold not-first:mt-3">{children}</h4>
      ),
      h5: ({ children }) => (
        <h5 className="text-sm font-semibold not-first:mt-3">{children}</h5>
      ),
      h6: ({ children }) => (
        <h6 className="text-xs font-semibold text-muted-foreground not-first:mt-3">
          {children}
        </h6>
      ),
      a: ({ href, children }) => {
        if (href?.startsWith("mention:")) {
          return (
            <span
              className={cn(
                "rounded px-0.5 font-medium",
                href.slice(8) === viewerId
                  ? "bg-primary text-primary-foreground"
                  : "bg-primary/20 text-primary"
              )}
            >
              @{memberNames.get(href.slice(8)) ?? "Unknown"}
            </span>
          )
        }
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={(ev) => ev.stopPropagation()}
            className="text-primary underline underline-offset-2 hover:opacity-80"
          >
            {children}
          </a>
        )
      },
      code: ({ children }) => (
        <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
          {children}
        </code>
      ),
      pre: ({ children }) => (
        <pre className="my-1 overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm whitespace-pre [&>code]:bg-transparent [&>code]:p-0">
          {children}
        </pre>
      ),
      blockquote: ({ children }) => (
        <blockquote className="my-1 border-l-2 border-border pl-3 text-muted-foreground">
          {children}
        </blockquote>
      ),
      ul: ({ children, className }) => (
        <ul
          className={cn(
            "my-1",
            className?.includes("contains-task-list")
              ? "list-none"
              : "list-disc pl-5"
          )}
        >
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol className="my-1 list-decimal pl-5">{children}</ol>
      ),
      table: ({ children }) => (
        <div className="my-1 overflow-x-auto">
          <table className="border-collapse text-sm">{children}</table>
        </div>
      ),
      th: ({ children }) => (
        <th className="border border-border px-2 py-1 text-left font-semibold">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="border border-border px-2 py-1">{children}</td>
      ),
      hr: () => <hr className="my-2 border-border" />,
      input: ({ type, checked }) =>
        type === "checkbox" ? (
          <input
            type="checkbox"
            checked={checked}
            disabled
            readOnly
            className="mr-1.5 align-middle accent-primary"
          />
        ) : null,
    }),
    [viewerId, memberNames]
  )

  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={components}
      urlTransform={urlTransform}
      disallowedElements={["img"]}
    >
      {source}
    </Markdown>
  )
}

function endBlocks(text: string) {
  let inFence = false
  let open: "quote" | "list" | null = null
  const out: string[] = []
  for (const line of text.split("\n")) {
    const fence = /^\s{0,3}(```|~~~)/.test(line)
    if (!inFence && open && line.trim() !== "") {
      const carriesOn =
        open === "quote"
          ? /^\s{0,3}>/.test(line)
          : /^\s*([-*+]|\d{1,9}[.)])\s/.test(line) || /^\s/.test(line)
      if (!carriesOn) {
        out.push("")
        open = null
      }
    }
    if (fence) {
      inFence = !inFence
    } else if (!inFence) {
      if (line.trim() === "") {
        open = null
      } else if (/^\s{0,3}>/.test(line)) {
        open = "quote"
      } else if (/^\s*([-*+]|\d{1,9}[.)])\s/.test(line)) {
        open = "list"
      }
    }
    out.push(line)
  }
  return out.join("\n")
}
