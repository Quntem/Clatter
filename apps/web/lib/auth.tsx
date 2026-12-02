import { createContext, useContext, useEffect, useRef, useState } from "react"
import { AuthState } from "keystone-lib"
import { trpc } from "./trpc"
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query"
import { httpBatchLink, httpSubscriptionLink, splitLink } from "@trpc/client"
import { EventSourcePolyfill } from "event-source-polyfill"
import { SplashScreen } from "@/components/client/SplashScreen"
import { useAppAuth } from "./appAuth"
import { watchQueryTimings } from "./debug"
import { removeAccount } from "./accounts"

type authContextType = {
  authState: null | AuthState
}

const authContext = createContext<authContextType>({
  authState: null,
})

export function AuthProvider({ children }: { children: React.JSX.Element }) {
  const authState = useAppAuth()
  const hadSession = useRef(false)
  useEffect(() => {
    if (!authState?.loaded) return
    if (authState?.data?.sessionId) {
      hadSession.current = true
      return
    }
    const next = hadSession.current
      ? ""
      : "?next=" +
        encodeURIComponent(window.location.pathname + window.location.search)
    window.location.replace("/auth" + next)
  }, [authState])
  return (
    <authContext.Provider
      value={{
        authState,
      }}
    >
      {authState.data !== null ? (
        <TrpcProvider key={authState.data.sessionId} authState={authState}>
          {children}
        </TrpcProvider>
      ) : (
        <SplashScreen visible />
      )}
    </authContext.Provider>
  )
}

export default function TrpcProvider({
  children,
  authState,
}: {
  children: React.JSX.Element
  authState: AuthState
}) {
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      queryCache: new QueryCache({
        onError: (error) => {
          const e = error as {
            data?: {
              code?: string
            }
            message?: string
          }
          const dead =
            e.data?.code === "UNAUTHORIZED" &&
            /verify session|expired session/i.test(e.message ?? "")
          const sessionId = authState.data?.sessionId
          if (dead && sessionId && !sessionId.startsWith("dev:"))
            removeAccount(sessionId)
        },
      }),
      defaultOptions: {
        queries: {
          retry: (failureCount, error) => {
            const code = (error as { data?: { code?: string } }).data?.code
            if (
              code === "UNAUTHORIZED" ||
              code === "FORBIDDEN" ||
              code === "NOT_FOUND" ||
              code === "BAD_REQUEST"
            )
              return false
            return failureCount < 3
          },
          refetchOnWindowFocus: (query) => query.state.status !== "error",
        },
      },
    })
    watchQueryTimings(client)
    return client
  })
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        splitLink({
          condition: (op) => op.type === "subscription",
          true: httpSubscriptionLink({
            url: "/trpc",
            EventSource: EventSourcePolyfill,
            eventSourceOptions: () =>
              ({
                headers: {
                  authorization: authState.data?.sessionId
                    ? "Bearer " + authState.data.sessionId
                    : "",
                },
              }) as EventSourceInit,
          }),
          false: httpBatchLink({
            url: "/trpc",
            headers() {
              return {
                authorization: "Bearer " + authState.data?.sessionId,
              }
            },
          }),
        }),
      ],
    })
  )
  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  )
}

export function useAuthContext() {
  return useContext(authContext)
}
