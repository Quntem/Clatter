const STANDALONE_CHANNEL_KEY = "clatter:standalone-channel"

export function rememberStandaloneChannel() {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(STANDALONE_CHANNEL_KEY, "1")
  }
}

export function isStandaloneChannelRemembered() {
  return (
    typeof window !== "undefined" &&
    window.sessionStorage.getItem(STANDALONE_CHANNEL_KEY) === "1"
  )
}

export function forgetStandaloneChannel() {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(STANDALONE_CHANNEL_KEY)
  }
}
