import type { PostHog } from "posthog-js"

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
let client: Promise<PostHog> | null = null

function load() {
  client ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(token!, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      defaults: "2026-08-30",
    })
    return posthog
  })
  return client
}

export function capture(event: string, properties?: Record<string, unknown>) {
  if (!token) return
  void load().then((posthog) => posthog.capture(event, properties))
}

if (token && typeof window !== "undefined") {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => void load(), { timeout: 4000 })
  } else {
    setTimeout(() => void load(), 2000)
  }
}
