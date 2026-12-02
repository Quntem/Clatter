"use client"

import { AuthState, useAuth } from "keystone-lib"
import { useDevSession } from "./devAuth"
import { useEffect, useMemo } from "react"
import { rememberAccount, useAccountStore } from "./accounts"

export function useAppAuth(): AuthState {
  const keystone = useAuth({
    keystoneUrl: process.env.NEXT_PUBLIC_KEYSTONE_URL!,
    appId: process.env.NEXT_PUBLIC_APP_ID!,
  })
  const dev = useDevSession()
  const store = useAccountStore()
  useEffect(() => {
    if (keystone.data?.sessionId) rememberAccount(keystone.data)
  }, [keystone.data])
  return useMemo(() => {
    if (dev) {
      return {
        loaded: true,
        data: {
          sessionId: dev.sessionId,
          user: dev.user,
        },
      } as unknown as AuthState
    }
    if (store.adding && (!keystone.loaded || keystone.data)) return keystone
    const cookie =
      keystone.data && !store.dismissed.includes(keystone.data.sessionId)
        ? keystone.data
        : null
    const saved = store.accounts.find((a) => a.user.id === store.active)
    if (saved && saved.user.id !== cookie?.user.id) {
      return {
        loaded: true,
        error: null,
        reload: keystone.reload,
        data: saved,
      } as unknown as AuthState
    }
    if (cookie || !keystone.loaded) return keystone
    return { ...keystone, data: null }
  }, [dev, keystone, store])
}
