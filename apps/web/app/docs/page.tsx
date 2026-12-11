import "../home.css"
import { BookOpen } from "lucide-react"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "API Docs - Clatter",
  description: "The official documentation for the Clatter public API!",
}

type Endpoint = {
  method: "GET" | "POST" | "DELETE"
  path: string
  summary: string
  params?: [name: string, description: string][]
  request?: string
  limit: number
  response: string
}

const endpoints: Endpoint[] = [
  {
    method: "GET",
    path: "/me",
    summary: "Returns information about the app you are authenticated as.",
    limit: 300,
    response: `{
  "app": {
    "id": string,
    "name": string,
    "description": string | null
  },
  "workspaceId": string,
  "memberId": string
}`,
  },
  {
    method: "GET",
    path: "/members",
    summary:
      "Lists members of your app's workspace. Sorted alphabetically by name.",
    limit: 120,
    params: [
      ["limit", "(Optional) 1-100 members range (default 50)"],
      ["after", "(Optional) A member ID. Responds with members after it."],
    ],
    response: `{
  "members": [
    {
      "id": string,
      "name": string,
      "isApp": boolean
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/channels",
    summary: "Lists all the channels your app can access.",
    limit: 120,
    response: `{
  "channels": [
    {
      "id": string,
      "name": string,
      "visibility": "PUBLIC" | "PRIVATE" | "DIRECT",
      "parentChannelId": string | null
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/channels/{channelId}",
    summary: "Returns a single channel your app can access.",
    limit: 300,
    response: `{
  "channel": {
    "id": string,
    "name": string,
    "visibility": "PUBLIC" | "PRIVATE | "DIRECT",
    "parentChannelId": string | null
  }
}`,
  },
  {
    method: "GET",
    path: "/channels/{channelId}/messages",
    summary:
      "Lists messages in a specific channel, in reverse chronological order.",
    params: [
      ["limit", "(Optional) 1-100 messages range (default 50)"],
      ["before", "(Optional) A message ID, returns messages older than it."],
    ],
    limit: 120,
    response: `{
  "messages": [
    {
      "id": string,
      "channelId": string,
      "text": string,
      "blocks": unknown[],
      "inReplyToId": string | null,
      "createdAt": string, // ISO 8601
      "updatedAt": string, // ISO 8601
      "sender": {
        "id": string,
        "name": string,
        "isApp": boolean
      }
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/channels/{channelId}/messages/{messageId}",
    summary: "Returns a single message.",
    limit: 300,
    response: `{
  "message": {
    "id": string,
    "channelId": string,
    "text": string,
    "blocks": unknown[],
    "inReplyToId": string | null,
    "createdAt": string, // ISO 8601
    "updatedAt": string, // ISO 8601
    "sender": {
      "id": string,
      "name": string,
      "isApp": boolean
    }
  }
}`,
  },
  {
    method: "POST",
    path: "/channels/{channelId}/messages",
    summary:
      "Sends a message as your app. You can mention a member using <@memberId>.",
    params: [
      ["text", "Provide text or blocks. Text is limited to 10000 characters."],
      ["blocks", "Raw message blocks (maximum 20). Provide text or blocks."],
      ["inReplyToId", "(Optional) ID of a message in the same channel."],
    ],
    request: `{
  "blocks": [
    {
      "type": "buttonrow",
      "content": {
        "buttons": [
          {
            "label": "Approve",
            "type": "primary",
            "id": "approve",
            "action": { "type": "webhookaction" }
          },
          { "label": "Decline", "id": "decline" }
        ]
      }
    }
  ]
}`,
    limit: 60,
    response: `{
  "message": {
    "id": string,
    "channelId": string,
    "text": string,
    "blocks": unknown[],
    "inReplyToId": string | null,
    "createdAt": string, // ISO 8601
    "updatedAt": string, // ISO 8601
    "sender": {
      "id": string,
      "name": string,
      "isApp": boolean
    }
  }
}`,
  },
  {
    method: "DELETE",
    path: "/channels/{channelId}/messages/{messageId}",
    summary: "Deletes a message. Limited to messages created by the app.",
    limit: 60,
    response: `{
  "deleteId": string
}`,
  },
]

function Code({ children }: { children: string }) {
  return (
    <pre className="bg-background-0 overflow-x-auto rounded-xl p-4 font-mono text-sm">
      <code>{children}</code>
    </pre>
  )
}

export default function Page() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-12 px-6 pb-32">
      <section className="my-[5dvh] flex flex-col items-center gap-4 text-center">
        <span className="bg-background-1 flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold">
          <BookOpen size={16} />
          API Docs
        </span>
        <h1 className="text-6xl font-semibold">
          Clatter <span className="text-gradient font-bold">API</span>
        </h1>
        <p className="max-w-xl">By developers, for developers.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Getting started</h2>
        <p>
          Create an app from the developer portal in your workspace (admins
          only). Every API is in this path, so if you don't see this line in
          your requests, you're doing something wrong. You must include your
          app's ID and secret as a bearer token, joined with a colon.
        </p>
        <Code>{`Base URL:  ${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "")}/api/v1
        
Authorization: Bearer <appId>:<appSecret>`}</Code>
        <Code>{`curl ${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "")}/api/v1/me \\
  -H "Authorization: Bearer <appId>:<appSecret>"`}</Code>
        <p>
          Keep your secret private. Request bodies are limited to 200 KB. Watch
          your limits!
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Errors</h2>
        <p>
          Errors return a JSON body like{" "}
          <code>{`{ "error": "Not found" }`}</code> with one of these status
          codes.
        </p>
        <ul className="list-disc pl-6">
          <li>
            <code>400</code> bad input or invalid JSON
          </li>
          <li>
            <code>401</code> invalid app credentials
          </li>
          <li>
            <code>403</code> app is deactivated, or tried to delete a message
            your app didn't send
          </li>
          <li>
            <code>404</code> not found, or the channel isn't visible to your app
          </li>
          <li>
            <code>413</code> body too large (&gt;200KB)
          </li>
          <li>
            <code>429</code> rate limit exceeded (&gt;120 requests)
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-10">
        <h2 className="text-2xl font-semibold">Endpoints</h2>
        {endpoints.map((e) => (
          <article key={e.method + e.path} className="flex flex-col gap-3">
            <h3 className="flex flex-wrap items-center gap-3 font-mono text-lg font-semibold">
              <span
                className={`bg-background-1 rounded-lg px-2.5 py-0.5 text-sm ${
                  e.method === "GET" ? "text-primary" : "text-secondary"
                }`}
              >
                {e.method}
              </span>
              {e.path}
            </h3>
            <p>{e.summary}</p>
            <p className="text-sm opacity-70">{e.limit}/min requests</p>
            {e.params && (
              <ul className="list-disc pl-6">
                {e.params.map(([name, description]) => (
                  <li key={name}>
                    <code className="font-semibold">{name}</code> {description}
                  </li>
                ))}
              </ul>
            )}
            {e.request && (
              <>
                <p className="text-sm font-semibold">Request body</p>
                <Code>{e.response}</Code>
              </>
            )}
            <p className="text-sm font-semibold">Response</p>
            <Code>{e.response}</Code>
          </article>
        ))}
      </section>
    </main>
  )
}
