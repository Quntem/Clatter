import "../home.css"
import { BookOpen } from "lucide-react"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "API Docs - Clatter",
  description: "The official documentation for the Clatter public API!",
}

type Endpoint = {
  method: "GET" | "POST" | "DELETE" | "PATCH"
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
      "Lists members of the selected workspace. Sorted alphabetically by name.",
    limit: 120,
    params: [
      ["limit", "(Optional) 1-100 members range (default 50)"],
      ["after", "(Optional) A member ID. Responds with members after it."],
    ],
    response: `{
  "members": [
    {
      "id": string,
      "userId": string | null,
      "name": string,
      "isApp": boolean,
      "role": "MEMBER" | "MANAGER" | "OWNER"
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/members/{membershipId}",
    summary:
      "Returns an active workspace member by their workspace membership ID.",
    limit: 120,
    response: `{
  "member": {
    "id": string,
    "userId": string,
    "name": string,
    "isApp": boolean,
    "role": "MEMBER" | "MANAGER" | "OWNER"
  }
}`,
  },
  {
    method: "GET",
    path: "/workspaces",
    summary: "Lists active workspaces where your app is installed.",
    limit: 120,
    response: `{
  "workspaces": [
    {
      "id": string,
      "name": string,
      "slug": string,
      "membershipId": string
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/members/{membershipId}/app-channel",
    summary:
      "Returns the channel ID for the existing APP conversation between your app and a workspace member.",
    limit: 120,
    response: `{ "channelId": string }`,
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
      "parentChannelId": string | null,
      "archived": boolean
    }
  ]
}`,
  },
  {
    method: "GET",
    path: "/channels/{channelId}",
    summary:
      "Returns a channel your app can access, including its accessible subchannels.",
    limit: 300,
    response: `{
  "channel": {
    "id": string,
    "name": string,
    "visibility": "PUBLIC" | "PRIVATE" | "DIRECT",
    "parentChannelId": string | null,
    "archived": boolean,
    "subChannels": [
      {
        "id": string,
        "name": string,
        "visibility": "PUBLIC" | "PRIVATE" | "DIRECT",
        "parentChannelId": string,
        "archived": boolean
      }
    ]
  }
}`,
  },
  {
    method: "POST",
    path: "/channels/{channelId}/subchannels",
    summary: "Creates a subchannel under a channel your app administers.",
    request: `{
  "name": "announcements",
  "visibility": "PUBLIC"
}`,
    limit: 30,
    response: `{ "channel": { "id": string, "name": string, "visibility": "PUBLIC" | "PRIVATE", "parentChannelId": string, "archived": boolean } }`,
  },
  {
    method: "PATCH",
    path: "/channels/{channelId}/subchannels/{subchannelId}",
    summary:
      "Archives or restores a subchannel of a channel your app administers.",
    request: `{ "archived": true }`,
    limit: 30,
    response: `{ "channel": { "id": string, "name": string, "visibility": "PUBLIC" | "PRIVATE", "parentChannelId": string, "archived": boolean } }`,
  },
  {
    method: "GET",
    path: "/channels/{channelId}/members",
    summary: "Lists the members of a channel your app can access.",
    limit: 120,
    response: `{
  "members": [
    {
      "id": string,
      "userId": string | null,
      "name": string,
      "isApp": boolean,
      "role": "MEMBER" | "ADMIN"
    }
  ]
}`,
  },
  {
    method: "POST",
    path: "/channels/{channelId}/members",
    summary: "Adds a workspace member to a channel your app administers.",
    request: `{ "memberId": "workspace-membership-id" }`,
    limit: 30,
    response: `{ "channelId": string, "memberId": string }`,
  },
  {
    method: "DELETE",
    path: "/channels/{channelId}/members/{memberId}",
    summary: "Removes a member from a channel your app administers.",
    limit: 30,
    response: `{ "channelId": string, "memberId": string }`,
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
      [
        "blocks",
        "Raw message blocks (maximum 20; serialized message content maximum 100 KB). Provide text or blocks.",
      ],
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
          {
            "label": "Open channel",
            "action": { "type": "navigatechannel", "channelId": "channel-id" }
          },
          {
            "label": "View website",
            "action": { "type": "openlink", "url": "https://example.com" }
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
    method: "PATCH",
    path: "/channels/{channelId}/messages/{messageId}",
    summary:
      "Edits a message created by your app. Provide text or replacement blocks.",
    params: [
      ["text", "Replacement message text, limited to 10000 characters."],
      [
        "blocks",
        "Replacement raw message blocks (maximum 20; serialized message content maximum 100 KB). Provide text or blocks.",
      ],
    ],
    request: `{ "text": "Updated message text" }`,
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
  "deletedId": string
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
        <p>
          Requests use your app&apos;s membership in its original workspace when
          the membership header is omitted. To use an installation in another
          workspace, set <code>x-clatter-membership-id</code> to that
          installation&apos;s <code>membershipId</code> from{" "}
          <code>/workspaces</code>. The membership must belong to your app and
          be active.
        </p>
        <Code>{`curl ${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "")}/api/v1/workspaces \\
  -H "Authorization: Bearer <appId>:<appSecret>"`}</Code>
        <Code>{`curl ${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "")}/api/v1/members \\
  -H "Authorization: Bearer <appId>:<appSecret>" \\
  -H "x-clatter-membership-id: <membershipId>"`}</Code>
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
            <code>429</code> rate limit exceeded. Limits are per app and
            endpoint, and are listed with each endpoint below.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold">Message blocks</h2>
        <p>
          Messages can be sent with <code>text</code>, <code>blocks</code>, or
          both. When <code>blocks</code> is present it is stored as provided;
          blocks are not validated against a fixed schema. The client currently
          renders <code>text</code>, <code>buttonrow</code>, <code>select</code>
          , and <code>input</code> blocks. The message <code>text</code> field
          in API responses is formed by joining the string content of its text
          blocks with newlines, so it is empty when there are no text blocks.
        </p>
        <p>
          A message may contain up to 20 blocks and up to 100 KB of serialized
          block content. String block content is limited to 10,000 characters.
          The request body limit is 200 KB. Mention syntax (
          <code>&lt;@memberId&gt;</code>) is recognized in text block content.
        </p>
        <p>
          A <code>buttonrow</code> block contains a <code>content.buttons</code>
          array. Buttons can have a <code>label</code>, optional <code>id</code>
          , and optional <code>type</code> such as <code>primary</code>. To make
          a button send a webhook when clicked, set its action to
          <code>{` { "type": "webhookaction", "includeValues": ["selectid"] }`}</code>
          and give it an ID. The optional <code>includeValues</code> list names
          select <code>actionId</code>s or input <code>id</code>s in the same
          message; their values are included in the button action webhook. A
          select block uses <code>content.actionId</code>. An input block uses
          <code>{` { "type": "input", "content": { "id": "name", "placeholder": "Your name" } }`}</code>
          . Its value is submitted only when a button includes its ID. Buttons
          can also use{" "}
          <code>{` { "type": "navigatechannel", "channelId": "..." }`}</code>
          to navigate to a channel in the current workspace, or
          <code>{` { "type": "openlink", "url": "https://..." }`}</code>
          to open an HTTP(S) URL in a new tab. Other block shapes are preserved
          in API responses for clients that understand them.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold">App Home</h2>
        <p>
          Enable App Home in your app&apos;s developer portal settings, then
          configure an <code>apphome.load</code> webhook. Clatter sends a POST
          when a member opens the app home. Return a JSON object containing a
          <code> blocks</code> array; those blocks are rendered as the home
          screen. App home actions are sent to the configured
          <code> apphome.action</code> webhook. Button and dialog actions
          include <code>actionId</code> and <code>includeValues</code>; select
          changes include <code>value</code>.
        </p>
        <Code>{`// apphome.load request
{
  "eventType": "apphome.load",
  "content": { "membershipId": string }
}

// apphome.load response
{ "blocks": unknown[] }

// apphome.action request
{
  "eventType": "apphome.action",
  "channelId": string,
  "content": {
    "blockType": "buttonrow" | "dialog" | "select",
    "actionId": string, // omitted for select changes
    "value": string, // present for select changes
    "membershipId": string,
    "eventType": "action" | "onChange",
    "includeValues": { [id: string]: string } // omitted for select changes
  }
}`}</Code>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold">Webhooks</h2>
        <p>
          Configure app webhooks in the developer portal. Each webhook is a URL
          subscribed to one event type. Clatter sends an HTTP POST with a JSON
          body, a <code>content-type: application/json</code> header, and your
          app&apos;s webhook secret in the
          <code> x-clatter-webhook-secret</code> header. Webhooks also include
          <code> x-clatter-membership-id</code>, the app membership ID for the
          workspace where the event occurred. Forward it on API requests to use
          that workspace. You can view or rotate the webhook secret in the
          developer portal. Rotating it takes effect immediately for all webhook
          events.
        </p>
        <ul className="list-disc pl-6">
          <li>
            <code>app.mention</code>: a message mentions your app with{" "}
            <code>&lt;@memberId&gt;</code>.
          </li>
          <li>
            <code>app.mention.reply</code>: a message replies to a message that
            mentioned your app.
          </li>
          <li>
            <code>app.directmessage</code>: a message is sent in a direct or app
            channel containing your app and one other member.
          </li>
          <li>
            <code>app.message.reply</code>: a message replies to a message sent
            by your app.
          </li>
          <li>
            <code>app.installed</code>: an admin installs or reactivates your
            app in a workspace. <code>content.userId</code> is the installing
            user&apos;s Clatter user ID.
          </li>
          <li>
            <code>message.action</code>: someone clicks a button or changes a
            select configured with a <code>webhookaction</code> on a message
            your app sent.
          </li>
          <li>
            <code>apphome.load</code>: a member opens your enabled App Home.
            Return <code>{`{ "blocks": [...] }`}</code> to render it.
          </li>
          <li>
            <code>apphome.action</code>: a member uses a button, dialog, or
            select on your App Home.
          </li>
        </ul>
        <p>App installation event payload:</p>
        <Code>{`{
  "eventType": "app.installed",
  "content": {
    "userId": string
  }
}`}</Code>
        <p>Message event payload:</p>
        <Code>{`{
  "eventType": "app.mention" | "app.mention.reply" | "app.directmessage" | "app.message.reply",
  "channelId": string,
  "content": {
    "id": string,
    "channelId": string,
    "content": { "blocks": unknown[] },
    "sentById": string,
    "inReplyToId": string | null,
    "createdAt": string,
    "updatedAt": string
  }
}`}</Code>
        <p>Message action event payloads:</p>
        <Code>{`{
  "eventType": "message.action",
  "channelId": string,
  "content": {
    "blockType": "buttonrow",
    "messageId": string,
    "actionId": string,
    "membershipId": string,
    "eventType": "action",
    "includeValues": { "selectid": "selectvalue", "name": "Ada" }
  }
}

{
  "eventType": "message.action",
  "channelId": string,
  "content": {
    "blockType": "select",
    "messageId": string,
    "actionId": string,
    "value": string,
    "membershipId": string,
    "eventType": "onChange"
  }
}`}</Code>
        <p>
          App Home event payloads are described above. App Home must be enabled
          in app settings for load requests and actions to be available.
        </p>
        <p>
          Message event delivery failures (including non-2xx responses) are
          logged. Button actions are sent to all matching action webhooks, and
          the action response reports how many deliveries were attempted.
        </p>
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
                <Code>{e.request}</Code>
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
