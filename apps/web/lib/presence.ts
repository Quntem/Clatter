export type Presence = "online" | "away" | "busy" | "offline"

export const presenceLabel: Record<Presence, string> = {
  online: "Online",
  away: "Away",
  busy: "Busy",
  offline: "Offline",
}