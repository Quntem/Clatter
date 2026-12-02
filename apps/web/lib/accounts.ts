"use client"

import { SessionData } from "keystone-lib"
import { useMemo, useSyncExternalStore } from "react"

export type SavedAccount = {
  sessionId: string
  user: {
    id: string
    name?: string
    email?: string
  }
}

type AccountStore = {
  active: string | null
  accounts: SavedAccount[]
  dismissed: string[]
  adding: boolean
}

const EMPTY: AccountStore = {
  active: null,
  accounts: [],
  dismissed: [],
  adding: false,
}
const listeners = new Set<() => void>()

function readRaw() {
  try {
    return localStorage.getItem("clatter-accounts")
  } catch {
    return null
  }
}

function parse(raw: string | null): AccountStore {
  if (!raw) return EMPTY
  try {
    return { ...EMPTY, ...JSON.parse(raw) }
  } catch (err) {
    console.warn("clatter-accounts is corrupted (how did you do that?)", err)
    return EMPTY
  }
}

function write(store: AccountStore) {
  try {
    localStorage.setItem("clatter-accounts", JSON.stringify(store))
  } catch {}
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

export function useAccountStore(): AccountStore {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null)
  return useMemo(() => parse(raw), [raw])
}

export function rememberAccount(session: SessionData) {
  const store = parse(readRaw())
  const { id, name, email } = session.user
  if (!store.adding && store.dismissed.includes(session.sessionId)) return
  const entry: SavedAccount = {
    sessionId: session.sessionId,
    user: {
      id,
      name,
      email,
    },
  }
  const rest = store.accounts.filter((a) => a.user.id !== id)
  write({
    ...store,
    accounts: [...rest, entry],
    active: store.adding || !store.active ? id : store.active,
    dismissed: store.adding ? [] : store.dismissed,
    adding: false,
  })
}

export function switchAccount(id: string) {
  write({ ...parse(readRaw()), active: id })
}

export function removeAccount(sessionId: string) {
  const store = parse(readRaw())
  const gone = store.accounts.find((a) => a.sessionId === sessionId)
  const accounts = store.accounts.filter((a) => a.sessionId !== sessionId)
  write({
    ...store,
    accounts,
    active:
      store.active === gone?.user.id
        ? (accounts[0]?.user.id ?? null)
        : store.active,
    dismissed: [...store.dismissed, sessionId].slice(-20),
  })
  return accounts.length
}

export function startSignIn() {
  write({ ...parse(readRaw()), adding: true, dismissed: [] })
}

export function startAddAccount(next: string) {
  if (!process.env.NEXT_PUBLIC_KEYSTONE_FRONTEND_URL) {
    throw new TypeError("NEXT_PUBLIC_KEYSTONE_FRONTEND_URL is not set")
  }
  write({ ...parse(readRaw()), adding: true, dismissed: [] })
  window.location.href = `${process.env.NEXT_PUBLIC_KEYSTONE_FRONTEND_URL}/appflow/${process.env.NEXT_PUBLIC_APP_ID}/acquire?redirect=${encodeURIComponent(window.location.origin + next)}`
}
