import {
  createHTTPHandler,
  createHTTPServer,
} from "@trpc/server/adapters/standalone"
import { appRouter } from "./router"
import { sessionIdContext } from "./trpc"
import { createServer } from "node:http"
import { handlePublicApi } from "./public-api"

const trpcHandler = createHTTPHandler({
  router: appRouter,
  basePath: "trpc",
  createContext: sessionIdContext,
})

const server = createServer((req, res) => {
  if (/^\/api\/v1(?:[/?]|$)/.test(req.url ?? "")) {
    void handlePublicApi(req, res)
    return
  }
  trpcHandler(req, res)
})

const port = Number(process.env.BACKEND_PORT ?? 3001)

server.listen(port)
