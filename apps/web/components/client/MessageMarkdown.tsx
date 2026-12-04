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
}: {
  text: string
  mentions?: string[]
  viewerId?: string
  memberNames: Map<string, string>
}) {
  const source = text.replace(/<@([0-9a-fA-F-]{36})>/g, (token, id: string) =>
    mentions?.includes(id) ? `[@](mention:${id})` : token
  )

  const components = useMemo<Components>(
    () => ({
      p: ({ children }) => (
        <p className="whitespace-pre-wrap not-first:mt-2">{children}</p>
      ),
      h1: ({ children }) => <p className="font-semibold">{children}</p>,
      h2: ({ children }) => <p className="font-semibold">{children}</p>,
      h3: ({ children }) => <p className="font-semibold">{children}</p>,
      h4: ({ children }) => <p className="font-semibold">{children}</p>,
      h5: ({ children }) => <p className="font-semibold">{children}</p>,
      h6: ({ children }) => <p className="font-semibold">{children}</p>,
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
      ul: ({ children }) => <ul className="my-1 list-disc pl-5">{children}</ul>,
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
