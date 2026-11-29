import { createContext, useContext, useEffect, useState } from "react";
import { AuthState } from "keystone-lib"
import { trpc } from "./trpc";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, httpSubscriptionLink, splitLink } from "@trpc/client";
import { EventSourcePolyfill } from "event-source-polyfill";
import { SplashScreen } from "@/components/client/SplashScreen";
import { useAppAuth } from "./appAuth";
import { watchQueryTimings } from "./debug";

type authContextType = {
    authState: null | AuthState
}

const authContext = createContext<authContextType>({
    authState: null
})

export function AuthProvider({children}: {children: React.JSX.Element}) {
    const authState = useAppAuth()
    useEffect(() => {
        if (!authState?.loaded) return
        if (!authState?.data?.sessionId) {
            window.location.replace("/auth?next=" + encodeURIComponent(window.location.pathname + window.location.search))
        }
    }, [authState])
    return <authContext.Provider value={{
        authState
    }}>
        {authState.data !== null ? <TrpcProvider authState={authState}>{children}</TrpcProvider> : <SplashScreen visible />}
    </authContext.Provider>
}

export default function TrpcProvider({children, authState}: {children: React.JSX.Element, authState: AuthState}) {
    const [queryClient] = useState(() => {
        const client = new QueryClient({
            defaultOptions: {
                queries: {
                    retry: (failureCount, error) => {
                        const code = (error as { data?: { code?: string } }).data?.code
                        if (code === "UNAUTHORIZED" || code === "FORBIDDEN" || code === "NOT_FOUND" || code === "BAD_REQUEST") return false
                        return failureCount < 3
                    },
                    refetchOnWindowFocus: query => query.state.status !== "error"
                }
            }
        })
        watchQueryTimings(client)
        return client
    });
    const [trpcClient] = useState(() =>
        trpc.createClient({
            links: [
                splitLink({
                    condition: (op) => op.type === 'subscription',
                    true: httpSubscriptionLink({
                        url: '/trpc',
                        EventSource: EventSourcePolyfill,
                        eventSourceOptions: () => ({
                            headers: {
                                authorization: authState.data?.sessionId ? "Bearer " + authState.data.sessionId : ""
                            }
                        } as EventSourceInit)
                    }),
                    false: httpBatchLink({
                        url: '/trpc',
                        headers() {
                            return {
                                authorization: "Bearer " + authState.data?.sessionId,
                            };
                        },
                    }),
                })
            ],
        }),
    );
    return <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    </trpc.Provider>
}

export function useAuthContext() {
    return useContext(authContext)
}
