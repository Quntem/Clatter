import { useEffect } from "react"

export function truncateTitle(text: string, max = 20) {
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "..." : text
}

export function usePageTitle(...parts: (string | false | null | undefined)[]) {
  const skip = parts.includes(false)
  const title = [...parts.filter(Boolean), "Clatter"].join(" - ")
  useEffect(() => {
    if (!skip) document.title = title
  }, [skip, title])
}
