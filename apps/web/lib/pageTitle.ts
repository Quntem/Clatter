import { useEffect } from "react"

export function usePageTitle(...parts: (string | false | null | undefined)[]) {
  const skip = parts.includes(false)
  const title = [...parts.filter(Boolean), "Clatter"].join(" - ")
  useEffect(() => {
    if (!skip) document.title = title
  }, [skip, title])
}
