import express from "express"
import fsPromises from "node:fs/promises"

const app = express()

app.use(express.json())

let config: object

const configExists = await fsPromises.exists("./botConfig.json")

if (configExists) {
    const configtext = await fsPromises.readFile("./botConfig.json", "utf-8")
    config = JSON.parse(configtext)
} else {
    await fsPromises.writeFile("./botConfig.json", JSON.stringify({
        users: {}
    }))
    config = {
        users: {}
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

app.listen(3020)