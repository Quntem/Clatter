import { google } from "@ai-sdk/google"
import { generateText } from "ai"
import express from "express"
import fsPromises from "node:fs/promises"

if (!process.env.WEBHOOK_SECRET) {
    console.log("Add WEBHOOK_SECRET in .env")
    process.exit(0)
}

const app = express()

const model = "gemma-4-26b-a4b-it"

app.use(express.json())

interface BotConfig {
    users: Record<string, { setupComplete?: boolean; customInstructions?: string }>
    workspaces: Record<string, { customInstructions?: string }>
    threads: Record<string, { starterMembershipId?: string; messages: Array<{ role: "user" | "assistant"; content: string }> }>
}

let config: BotConfig

const configExists = await fsPromises.exists("./botConfig.json")

if (configExists) {
    const configtext = await fsPromises.readFile("./botConfig.json", "utf-8")
    config = JSON.parse(configtext) as BotConfig
    config.users ??= {}
    config.workspaces ??= {}
    config.threads ??= {}
} else {
    await fsPromises.writeFile("./botConfig.json", JSON.stringify({
        users: {},
        threads: {},
        workspaces: {}
    }))
    config = {
        users: {},
        threads: {},
        workspaces: {}
    }
}

async function saveConfig() {
    await fsPromises.writeFile("./botConfig.json", JSON.stringify(config))
}

// Message webhooks carry the sender as `content.sentById`; only action
// webhooks carry `content.membershipId` directly.
function getMembershipId(content: { membershipId?: string; sentById?: string }) {
    return content.membershipId ?? content.sentById
}

const requestHeaders = new Headers()

requestHeaders.append("Content-Type", "application/json");
requestHeaders.append("Authorization", `Bearer ${process.env.APP_ID}:${process.env.APP_SECRET}`);

app.post("/webhook/direct", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    console.log(req.body.content.content)
    const membershipId = getMembershipId(req.body.content)
    if (!membershipId || !config.users[membershipId]?.setupComplete) {
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "Welcome to AI Connector. AI Connecter uses a Large language Model and can sometimes make mistakes. To start using AI Connector, press the button below. To manage your settings, send '!config' in this direct message."
                    },
                    {
                        type: "buttonrow",
                        content: {
                            buttons: [
                                {
                                    label: "Continue",
                                    type: "primary",
                                    id: "direct.setup.continue",
                                    action: {
                                        type: "webhookaction"
                                    }
                                }
                            ]
                        }
                    }
                ]
            })
        })
    }
    if (req.body.content.content.blocks[0].content == "!config") {
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "⚙️**AI Connector Settings**"
                    },
                    {
                        type: "text",
                        content: "Pick a setting from the list below"
                    },
                    {
                        type: "select",
                        content: {
                            "onChange": {
                                "type": "webhookation"
                            },
                            "id": "settings.menu.select",
                            "options": [
                                {
                                    "label": "Custom Instructions (Personal)",
                                "value": "custom-instructions-personal"
                                },
                                {
                                    "label": "Custom Instructions (Workspace)",
                                    "value": "custom-instructions-workspace"
                                }
                            ]
                        }
                    }
                ]
            })
        })
    }
    res.status(200).json({recieved: true})
})

app.post("/webhook/action", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    console.log(req.body)
    if (req.body.content.actionId == "direct.setup.continue") {
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages/" + req.body.content.messageId, {
            method: "DELETE",
            headers: requestHeaders,
        })
        config.users[req.body.content.membershipId] = {
            ...config.users[req.body.content.membershipId],
            setupComplete: true
        }
        await saveConfig()
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "Setup complete. To use AI Connector, send a message here, or add me to a channel and mention me."
                    },
                ]
            })
        })
    } else if (req.body.content.actionId == "settings.menu.select") {
        if (req.body.content.value == "custom-instructions-workspace") {
            await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
                method: "POST",
                headers: requestHeaders,
                body: JSON.stringify({
                    blocks: [
                        {
                            type: "text",
                            content: "Set Workspace custom Instructions. These apply to all threads in the workspace."
                        },
                        {
                            type: "input",
                            content: {
                                placeholder: "Custom Instructions",
                                id: "instructions",
                                expanded: true
                            }
                        },
                        {
                            type: "buttonrow",
                            content: {
                                buttons: [
                                    {
                                        label: "Save",
                                        type: "primary",
                                        id: "settings.page.custom-instructions-workspace.save",
                                        action: {
                                            type: "webhookaction",
                                            includeValues: [
                                                "instructions"
                                            ]
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                })
            })
        } else if (req.body.content.value == "custom-instructions-personal" || req.body.content.value == "custom-instrcutions-personal") {
            await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
                method: "POST",
                headers: requestHeaders,
                body: JSON.stringify({
                    blocks: [
                        {
                            type: "text",
                            content: "Set personal custom Instructions. These apply to threads started by you."
                        },
                        {
                            type: "input",
                            content: {
                                placeholder: "Custom Instructions",
                                id: "instructions",
                                expanded: true
                            }
                        },
                        {
                            type: "buttonrow",
                            content: {
                                buttons: [
                                    {
                                        label: "Save",
                                        type: "primary",
                                        id: "settings.page.custom-instructions-personal.save",
                                        action: {
                                            type: "webhookaction",
                                            includeValues: [
                                                "instructions"
                                            ]
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                })
            })
        }
    } else if (req.body.content.actionId == "settings.page.custom-instructions-workspace.save") {
        const me = await fetch(process.env.BASE_URL + "/api/v1/me", {
            method: "GET",
            headers: requestHeaders,
        })
        const meJson = await me.json()
        const user = await fetch(process.env.BASE_URL + "/api/v1/members/" + req.body.content.membershipId, {
            method: "GET",
            headers: requestHeaders,
        })
        const userJson = user.ok ? await user.json() : null
        if (!userJson?.member) {
            await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
                method: "POST",
                headers: requestHeaders,
                body: JSON.stringify({
                    blocks: [{
                        type: "text",
                        content: "❌ Could not verify your workspace role. Please try again."
                    }]
                })
            })
            return res.status(200).json({ recieved: true })
        }
        if (userJson.member.role == "MEMBER") {
            await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
                method: "POST",
                headers: requestHeaders,
                body: JSON.stringify({
                    blocks: [
                        {
                            type: "text",
                            content: "❌ You do not have permission to set workspace custom instructions"
                        },
                    ]
                })
            })
            return
        }
        config.workspaces[meJson.workspaceId] = {
            ...config.workspaces[meJson.workspaceId],
            customInstructions: req.body.content.includeValues.instructions
        }
        await saveConfig()
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "✅ Saved"
                    },
                ]
            })
        })
    } else if (req.body.content.actionId == "settings.page.custom-instructions-personal.save") {
        config.users[req.body.content.membershipId] = {
            ...config.users[req.body.content.membershipId],
            customInstructions: req.body.content.includeValues.instructions
        }
        await saveConfig()
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "✅ Saved"
                    },
                ]
            })
        })
    }
    res.status(200).json({recieved: true})
})

app.post("/webhook/mention", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    const membershipId = getMembershipId(req.body.content)
    if (!membershipId || !config.users[membershipId]?.setupComplete) {
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "You have not set up Ai Connector yet. Send a message to the app to get started"
                    },
                ],
                inReplyToId: req.body.content.id
            })
        })
        return
    }
    if (req.body.content.inReplyToId !== null) return
    config.threads[req.body.content.id] = {
        starterMembershipId: membershipId,
        messages: [
            {
                role: "user",
                content: req.body.content.content.blocks[0].content
            }
        ]
    }
    await saveConfig()
    const thinkres = await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({
            blocks: [
                {
                    type: "text",
                    content: "Thinking..."
                },
            ],
            inReplyToId: req.body.content.id
        })
    })
    const thinkresJson = await thinkres.json()
    const me = await fetch(process.env.BASE_URL + "/api/v1/me", { method: "GET", headers: requestHeaders })
    const meJson = await me.json()
    const instructions = [
        "You are a helpful AI agent in a chat app, clatter",
        config.workspaces[meJson.workspaceId]?.customInstructions
            ? `## Workspace Instructions\n${config.workspaces[meJson.workspaceId].customInstructions}`
            : "",
        config.users[membershipId]?.customInstructions
            ? `## Personal Instructions\n${config.users[membershipId].customInstructions}`
            : "",
    ].filter(Boolean).join("\n\n")
    const result = await generateText({
        model: google(model),
        instructions,
        messages: config.threads[req.body.content.id].messages
    })
    await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages/" + thinkresJson.message.id, {
        method: "DELETE",
        headers: requestHeaders,
    })
    await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({
            blocks: [
                {
                    type: "text",
                    content: result.text
                },
            ],
            inReplyToId: req.body.content.id
        })
    })
    config.threads[req.body.content.id].messages.push({
        role: "assistant",
        content: result.text
    })
    await saveConfig()
    res.status(200).json({recieved: true})
})

app.post("/webhook/mention-reply", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    console.log(req.body)
    config.threads[req.body.content.inReplyToId].messages.push({
        role: "user",
        content: req.body.content.content.blocks[0].content
    })
    await saveConfig()
    const thinkres = await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({
            blocks: [
                {
                    type: "text",
                    content: "Thinking..."
                },
            ],
            inReplyToId: req.body.content.inReplyToId
        })
    })
    const thinkresJson = await thinkres.json()
    try {
        const thread = config.threads[req.body.content.inReplyToId]
        const me = await fetch(process.env.BASE_URL + "/api/v1/me", { method: "GET", headers: requestHeaders })
        const meJson = await me.json()
        const instructions = [
            "You are a helpful AI agent in a chat app, clatter",
            config.workspaces[meJson.workspaceId]?.customInstructions
                ? `## Workspace Instructions\n${config.workspaces[meJson.workspaceId].customInstructions}`
                : "",
            thread?.starterMembershipId && config.users[thread.starterMembershipId]?.customInstructions
                ? `## Personal Instructions\n${config.users[thread.starterMembershipId].customInstructions}`
                : "",
        ].filter(Boolean).join("\n\n")
        const result = await generateText({
            model: google(model),
            instructions,
            messages: config.threads[req.body.content.inReplyToId].messages
        })
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages/" + thinkresJson.message.id, {
            method: "DELETE",
            headers: requestHeaders,
        })
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: result.text
                    },
                ],
                inReplyToId: req.body.content.inReplyToId
            })
        })
        config.threads[req.body.content.inReplyToId].messages.push({
            role: "assistant",
            content: result.text
        })
        await saveConfig()
    } catch {
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages/" + thinkresJson.message.id, {
            method: "DELETE",
            headers: requestHeaders,
        })
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "There was an error with the generation. Try again later."
                    },
                ],
                inReplyToId: req.body.content.inReplyToId
            })
        })
    }
    res.status(200).json({recieved: true})
})

app.listen(3020)
