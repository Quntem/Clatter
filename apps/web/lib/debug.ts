"use client"

import { QueryClient } from "@tanstack/react-query"
import { useSyncExternalStore } from "react"

export type DebugEntry = {
  id: number
  label: string
  ms: number
  detail?: string
}

const NO_ENTRIES: DebugEntry[] = []

let enabledCache: boolean | null = null
let entries: DebugEntry[] = NO_ENTRIES
let nextId = 1
let nav: {
  label: () => string
  start: number
  loadMs?: number
} | null = null
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readEnabled() {
  if (enabledCache === null) {
    try {
      enabledCache = localStorage.getItem("clatter-debug") === "true"
    } catch {
      enabledCache = false
    }
  }
  return enabledCache
}

export function setDebugEnabled(value: boolean) {
  enabledCache = value
  try {
    localStorage.setItem("clatter-debug", String(value))
  } catch {}
  if (!value) entries = NO_ENTRIES
  emit()
}

export const useDebugEnabled = () =>
  useSyncExternalStore(subscribe, readEnabled, () => false)
export const useDebugEntries = () =>
  useSyncExternalStore(
    subscribe,
    () => entries,
    () => NO_ENTRIES
  )

export function logTiming(label: string, ms: number, detail?: string) {
  if (!readEnabled()) return
  entries = [
    {
      id: nextId++,
      label,
      ms: Math.round(ms),
      detail,
    },
    ...entries,
  ].slice(0, 6)
  emit()
}

export function beginNav(label: () => string) {
  if (readEnabled()) {
    nav = {
      label,
      start: performance.now(),
    }
  }
}

export function navLoaded() {
  if (nav) nav.loadMs = performance.now() - nav.start
}

export function endNav() {
  if (!nav) return
  const total = performance.now() - nav.start
  const detail =
    nav.loadMs === undefined
      ? undefined
      : `data ${Math.round(nav.loadMs)}ms + render ${Math.round(total - nav.loadMs)}ms`
  logTiming(nav.label(), total, detail)
  nav = null
}

function queryLabel(key: readonly unknown[]) {
  const path = key[0]
  return Array.isArray(path) ? path.join(".") : String(path)
}

export function watchQueryTimings(client: QueryClient) {
  const started = new Map<string, number>()
  client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated") return
    const hash = event.query.queryHash
    if (event.action.type === "fetch") {
      started.set(hash, performance.now())
    } else if (
      event.action.type === "success" ||
      event.action.type === "error"
    ) {
      const start = started.get(hash)
      if (start === undefined) return
      started.delete(hash)
      logTiming(
        queryLabel(event.query.queryKey),
        performance.now() - start,
        event.action.type === "error" ? "failed" : undefined
      )
    }
  })
}
