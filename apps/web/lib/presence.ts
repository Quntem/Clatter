export type Presence = "online" | "away" | "busy" | "offline"

export const presenceOrder: Record<Presence, number> = {
  online: 0,
  busy: 1,
  away: 2,
  offline: 3,
}

export const presenceLabel: Record<Presence, string> = {
  online: "Online",
  away: "Away",
  busy: "Busy",
  offline: "Offline",
}
