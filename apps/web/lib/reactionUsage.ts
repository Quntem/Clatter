export const DEFAULT_REACTIONS = ["👍", "👀", "🆗"]

export const encodeEmoji = (emoji: string) =>
  Array.from(emoji, (c) => c.codePointAt(0)!.toString(16)).join("-")
export const decodeEmoji = (key: string) => {
  if (!/^[0-9a-f]{1,6}(-[0-9a-f]{1,6})*$/.test(key)) return key
  try {
    return String.fromCodePoint(...key.split("-").map((h) => parseInt(h, 16)))
  } catch {
    return key
  }
}

function read(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem("clatter:reaction-usage") ?? "{}")
  } catch {
    return {}
  }
}

export function topReactions(count = 3) {
  const ranked = Object.entries(read())
    .sort((a, b) => b[1] - a[1])
    .map(([emoji]) => emoji)
  return [
    ...ranked,
    ...DEFAULT_REACTIONS.filter((emoji) => !ranked.includes(emoji)),
  ].slice(0, count)
}

export function recordReaction(emoji: string) {
  const usage = read()
  usage[emoji] = (usage[emoji] ?? 0) + 1
  try {
    localStorage.setItem("clatter:reaction-usage", JSON.stringify(usage))
  } catch (err) {
    console.warn("Couldn't save reaction usage", err)
  }
  return topReactions()
}
