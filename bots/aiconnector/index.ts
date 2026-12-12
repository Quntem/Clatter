import { google } from "@ai-sdk/google"
import { generateText } from "ai"
import express from "express"
import fsPromises from "node:fs/promises"

const app = express()

const model = "gemma-4-26b-a4b-it"

app.use(express.json())

let config: object

const configExists = await fsPromises.exists("./botConfig.json")

if (configExists) {
    const configtext = await fsPromises.readFile("./botConfig.json", "utf-8")
    config = JSON.parse(configtext)
} else {
    await fsPromises.writeFile("./botConfig.json", JSON.stringify({
        users: {},
        threads: {}
    }))
    config = {
        users: {},
        threads: {}
    }
}

async function saveConfig() {
    await fsPromises.writeFile("./botConfig.json", JSON.stringify(config))
}

const requestHeaders = new Headers()

requestHeaders.append("Content-Type", "application/json");
requestHeaders.append("Authorization", `Bearer ${process.env.APP_ID}:${process.env.APP_SECRET}`);

app.post("/webhook/direct", async (req, res) => {
    console.log(req.body.content.content)
    if (!Object.keys(config.users).includes(req.body.content.membershipId)) {
        fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages", {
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
    res.status(200).json({recieved: true})
})

app.post("/webhook/action", async (req, res) => {
    console.log()
    if (req.body.content.actionId == "direct.setup.continue") {
        await fetch(process.env.BASE_URL + "/api/v1/channels/" + req.body.channelId + "/messages/" + req.body.content.messageId, {
            method: "DELETE",
            headers: requestHeaders,
        })
        config.users[req.body.content.membershipId] = {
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
    }
    res.status(200).json({recieved: true})
})

app.post("/webhook/mention", async (req, res) => {
    if (!Object.keys(config.users).includes(req.body.content.membershipId)) {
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
    const result = await generateText({
        model: google(model),
        instructions: "You are a helpful AI agent in a chat app, clatter",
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
        const result = await generateText({
            model: google(model),
            instructions: "You are a helpful AI agent in a chat app, clatter",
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
