"use client"

import { ArrowLeft } from "lucide-react"
import { useEffect, useState } from "react"
import { useAppAuth } from "@/lib/appAuth"
import {
  createDevAccount,
  DEV_AUTH_ENABLED,
  signInDevAccount,
  signInDevSession,
  useDevAccounts,
  useRemoteDevAccounts,
} from "@/lib/devAuth"

import "../home.css"
import { startSignIn } from "@/lib/accounts"

function safeNext(raw: string | undefined) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/client"
  return raw
}

function goToKeystone(next: string) {
  if (!process.env.NEXT_PUBLIC_KEYSTONE_FRONTEND_URL)
    throw new TypeError("NEXT_PUBLIC_KEYSTONE_FRONTEND_URL is not set")
  startSignIn()
  window.location.href = `${process.env.NEXT_PUBLIC_KEYSTONE_FRONTEND_URL!}/appflow/${process.env.NEXT_PUBLIC_APP_ID}/acquire?redirect=${encodeURIComponent(window.location.origin + next)}`
}

export default function Page() {
  const authState = useAppAuth()
  const [leaving, setLeaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    if (!authState.loaded || !authState.data?.sessionId) return
    window.location.replace(
      safeNext(
        new URLSearchParams(window.location.search)
          .getAll("next")
          .filter(Boolean)[0]
      )
    )
  }, [authState])

  useEffect(() => {
    console.log("Auth state:", authState)
    console.log(
      "Next:",
      new URLSearchParams(window.location.search).get("next")
    )
  }, [authState])

  const busy = !authState.loaded || !!authState.data?.sessionId || leaving

  function handleSignIn() {
    setProblem(null)
    setLeaving(true)
    try {
      goToKeystone(
        safeNext(
          new URLSearchParams(window.location.search)
            .getAll("next")
            .filter(Boolean)[0]
        )
      )
    } catch (err) {
      setLeaving(false)
      if (!(err instanceof TypeError)) throw err
      console.warn("keystone sign-in failed to start", err)
      setProblem("Sign-in isn't configured properly. Try again later.")
    }
  }

  return (
    <div className="text-text-primary">
      <title>Authentication - Clatter</title>
      <a href={"./"}>
        <ArrowLeft className="fixed top-6 left-6" />
      </a>
      <div className="flex h-dvh flex-col items-center gap-12 py-[10dvh] text-center">
        <div className="flex flex-col items-center gap-4">
          <img src={"/home/icon/regular_64x64.png"} height={48} width={48} />
          <h1 className="text-4xl font-semibold">Clatter Authentication</h1>
        </div>
        <button
          onClick={handleSignIn}
          disabled={busy}
          className="frame muted flex flex-row items-center gap-2 disabled:cursor-default disabled:opacity-60"
        >
          {!busy && (
            <img src={"/home/icon/quntem_24x24.png"} height={16} width={16} />
          )}{" "}
          {!authState.loaded
            ? "Checking session..."
            : !!authState.data?.sessionId
              ? "Redirecting..."
              : leaving
                ? "Opening KeyStone..."
                : "Sign in with KeyStone"}
        </button>
        {DEV_AUTH_ENABLED && (
          <DevAccounts
            onSignedIn={() =>
              window.location.assign(
                safeNext(
                  new URLSearchParams(window.location.search)
                    .getAll("next")
                    .filter(Boolean)[0]
                )
              )
            }
          />
        )}
        {problem && (
          <p role="alert" className="-mt-6 text-sm text-red-500">
            {problem}
          </p>
        )}
        {/* Replace this with a video showcasing Clatter with application */}
        <img
          src={"/home/showcases/placeholder.png"}
          className="hover:outline-background-2 min-h-0 max-w-full flex-1 rounded-xl object-contain outline-0 drop-shadow-2xl transition-all duration-100 ease-in hover:scale-102 hover:outline-5"
        />
      </div>
    </div>
  )
}

function DevAccounts({ onSignedIn }: { onSignedIn: () => void }) {
  const local = useDevAccounts()
  const remote = useRemoteDevAccounts()
  const accounts = [
    ...local,
    ...remote.filter((r) => !local.some((l) => l.user.id === r.user.id)),
  ]
  const [name, setName] = useState("")
  return (
    <div className="mx-4 -mt-6 flex max-w-full flex-col items-center gap-3 rounded-lg border border-dashed p-4 text-sm">
      <div className="font-medium">Development accounts</div>
      <form
        className="flex flex-row gap-2"
        onSubmit={(ev) => {
          ev.preventDefault()
          createDevAccount(name.trim() || `Test User ${accounts.length + 1}`)
          onSignedIn()
        }}
      >
        <input
          value={name}
          onChange={(ev) => setName(ev.target.value)}
          placeholder={`Test User ${accounts.length + 1}`}
          className="rounded-md border px-2 py-1"
        />
        <button type="submit" className="frame muted">
          Create test account
        </button>
      </form>
      <div className="flex flex-row flex-wrap justify-center gap-2">
        {accounts.map((account) => (
          <button
            key={account.user.id}
            className="frame muted"
            onClick={() => {
              signInDevSession(account)
              onSignedIn()
            }}
          >
            Sign in as {account.user.name}
          </button>
        ))}
      </div>
    </div>
  )
}
