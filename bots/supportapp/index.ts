import { google } from "@ai-sdk/google"
import { generateText } from "ai"
import express from "express"
import { randomUUID } from "node:crypto"
import fsPromises from "node:fs/promises"

if (!process.env.WEBHOOK_SECRET) {
    console.log("Add WEBHOOK_SECRET in .env")
    process.exit(0)
}

const app = express()

app.use(express.json())

interface SupportConfig {
    tickets: Record<string, {
        createdBy: string
        createdAt: string
        title: string
        description: string
        catagory: string
        assignedTo: string
        channel: string
        supportChannelId: string
        resolved: boolean
    }>
    channels: Record<string, {
        description: string
        messageId: string
        closed: boolean
        catagories: Array<{
            name: string
            linkedUsers: string[]
        }>
    }>
}

let config: SupportConfig

const configExists = await fsPromises.exists("./botConfig.json")

if (configExists) {
    const configText = await fsPromises.readFile("./botConfig.json", "utf-8")
    config = JSON.parse(configText) as SupportConfig
    config.tickets ??= {}
    config.channels ??= {}
    for (const channel of Object.values(config.channels)) {
        channel.messageId ??= ""
        channel.closed ??= false
    }
} else {
    config = {
        tickets: {},
        channels: {}
    }
    await fsPromises.writeFile("./botConfig.json", JSON.stringify(config, null, 2))
}

async function saveConfig() {
    await fsPromises.writeFile("./botConfig.json", JSON.stringify(config, null, 2))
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
    res.status(200).json({recieved: true})
})

app.post("/webhook/action", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    console.log(req.body)
    const content = req.body?.content
    const actionId = content?.actionId
    const channelMatch = typeof actionId === "string"
        ? actionId.match(/^supportchannel\.config:(.+)$/)
        : null
    const categoryMatch = typeof actionId === "string"
        ? actionId.match(/^supportchannel\.setup\.catagories\.add:(.+)$/)
        : null
    const doneMatch = typeof actionId === "string"
        ? actionId.match(/^supportchannel\.setup\.done:(.+)$/)
        : null

    if (channelMatch) {
        const supportChannelId = channelMatch[1]
        const description = content?.includeValues?.description
        if (typeof description !== "string" || !config.channels[supportChannelId]) {
            return res.status(400).json({ error: "Invalid support channel description" })
        }

        config.channels[supportChannelId].description = description.trim()
        await saveConfig()

        const actionChannelId = req.body?.channelId
        if (typeof actionChannelId !== "string") {
            return res.status(400).json({ error: "Missing action channel ID" })
        }

        const confirmationRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(actionChannelId)}/messages`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: "✅ Support channel description saved. Now, create catagories. Use the form below to add one",
                    },
                    {
                        type: "dialog",
                        content: {
                            id: `supportchannel.setup.catagories.add:${supportChannelId}`,
                            buttonLabel: "➕ Create",
                            title: `Create Catagory`,
                            submittable: true,
                            action: {
                                type: "webhookaction",
                                includeValues: [
                                    "title",
                                    "userIds"
                                ]
                            },
                            blocks: [
                                {
                                    type: "text",
                                    content: "**Catagory Name**\nThis will be shown in the list of catagories"
                                },
                                {
                                    type: "input",
                                    content: {
                                        id: "title",
                                        placeholder: "Title"
                                    }
                                },
                                {
                                    type: "text",
                                    content: "**User IDs**\nseparated by commas, leave blank to just include you"
                                },
                                {
                                    type: "input",
                                    content: {
                                        id: "userIds",
                                        expanded: true,
                                        placeholder: "User IDs"
                                    }
                                }
                            ]
                        }
                    },
                    {
                        type: "buttonrow",
                        content: {
                            buttons: [
                                {
                                    label: "✅ Done",
                                    type: "primary",
                                    id: `supportchannel.setup.done:${supportChannelId}`,
                                    action: {
                                        type: "webhookaction",
                                    }
                                }
                            ]
                        }
                    }
                ],
            }),
        })
        if (!confirmationRes.ok) {
            console.error("Could not send support setup confirmation", confirmationRes.status, await confirmationRes.text())
            return res.status(502).json({ error: "Could not send support setup confirmation" })
        }
    } else if (categoryMatch) {
        const supportChannelId = categoryMatch[1]
        const channelConfig = config.channels[supportChannelId]
        const name = content?.includeValues?.title?.trim()
        const submitterId = content?.membershipId
        const userIdsInput = content?.includeValues?.userIds

        if (!channelConfig || typeof name !== "string" || !name || typeof submitterId !== "string" || typeof userIdsInput !== "string") {
            return res.status(400).json({ error: "Invalid support category" })
        }

        const linkedUsers = userIdsInput
            .split(",")
            .map((id: string) => id.trim())
            .filter(Boolean)
        if (linkedUsers.length === 0) linkedUsers.push(submitterId)

        channelConfig.catagories.push({ name, linkedUsers: [...new Set(linkedUsers)] })
        await saveConfig()

        const actionChannelId = req.body?.channelId
        if (typeof actionChannelId !== "string") {
            return res.status(400).json({ error: "Missing action channel ID" })
        }

        const confirmationRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(actionChannelId)}/messages`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [{
                    type: "text",
                    content: `✅ Category **${name}** saved.`,
                }],
            }),
        })
        if (!confirmationRes.ok) {
            console.error("Could not send category confirmation", confirmationRes.status, await confirmationRes.text())
            return res.status(502).json({ error: "Could not send category confirmation" })
        }
    } else if (doneMatch) {
        const supportChannelId = doneMatch[1]
        if (!config.channels[supportChannelId]) {
            return res.status(400).json({ error: "Invalid support setup action" })
        }

        const actionChannelId = req.body?.channelId
        if (typeof actionChannelId !== "string") {
            return res.status(400).json({ error: "Missing action channel ID" })
        }

        const confirmationRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(actionChannelId)}/messages`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [{ type: "text", content: "✅ **Setup Complete**\nA message has been sent in the support channel containing a form. Users can use the form to open a ticket" }],
            }),
        })
        if (!confirmationRes.ok) {
            console.error("Could not send setup completion message", confirmationRes.status, await confirmationRes.text())
            return res.status(502).json({ error: "Could not send setup completion message" })
        }
        const channelMessage = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(supportChannelId)}/messages`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    { type: "text", content: "🎫 **Support**\nUse the form below to open a ticket." },
                    {
                        type: "dialog",
                        content: {
                            id: `supportticket.open:${supportChannelId}`,
                            buttonLabel: "➕ Open Ticket",
                            title: "Open Support Ticket",
                            submittable: true,
                            action: {
                                type: "webhookaction",
                                includeValues: [
                                    "catagory",
                                    "title",
                                    "description"
                                ]
                            },
                            blocks: [
                                {
                                    type: "text",
                                    content: "Please fill in the form. You will be added into a private channel with the user(s) responsible for that catagory"
                                },
                                {
                                    type: "select",
                                    content: {
                                        id: "catagory",
                                        label: "Description",
                                        "options": config.channels[supportChannelId].catagories.map(item => {return {
                                            label: item.name,
                                            value: item.name
                                        }})
                                    }
                                },
                                {
                                    type: "input",
                                    content: {
                                        id: "title",
                                        label: "Title",
                                        placeholder: "Title of the issue"
                                    }
                                },
                                {
                                    type: "input",
                                    content: {
                                        id: "description",
                                        expanded: true,
                                        label: "Description",
                                        placeholder: "Description of the issue"
                                    }
                                }
                            ]
                        }
                    }
                ],
            }),
        })
    }

    res.status(200).json({recieved: true})
})

app.post("/webhook/mention", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    const channelId = req.body?.channelId
    const membershipId = req.body?.content && getMembershipId(req.body.content)
    if (typeof channelId !== "string" || typeof membershipId !== "string") {
        return res.status(400).json({ error: "Missing channel or sender membership ID" })
    }

    if (config.channels[channelId]) {
        return res.status(200).json({ received: true })
    }

    try {
        const [appChannelRes, channelRes] = await Promise.all([
            fetch(`${process.env.BASE_URL}/api/v1/members/${encodeURIComponent(membershipId)}/app-channel`, {
                method: "GET",
                headers: requestHeaders,
            }),
            fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(channelId)}`, {
                method: "GET",
                headers: requestHeaders,
            }),
        ])

        if (!appChannelRes.ok || !channelRes.ok) {
            console.error("Could not load channels for support setup", {
                appChannelStatus: appChannelRes.status,
                channelStatus: channelRes.status,
            })
            return res.status(502).json({ error: "Could not load support setup channels" })
        }

        const { channelId: appChannelId } = await appChannelRes.json() as { channelId: string }
        const { channel } = await channelRes.json() as { channel: { name: string } }
        if (!appChannelId || !channel?.name) {
            return res.status(502).json({ error: "Invalid channel response from Clatter" })
        }

        const messageRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(appChannelId)}/messages`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                blocks: [
                    {
                        type: "text",
                        content: `⚙️ **Support App added to #${channel.name}**\nUse the dialog below to configure it`,
                    },
                    {
                        type: "dialog",
                        content: {
                            id: `supportchannel.config:${channelId}`,
                            buttonLabel: "🔧 Configure",
                            title: `Set Up #${channel.name}`,
                            submittable: true,
                            action: {
                                type: "webhookaction",
                                includeValues: [
                                    "description"
                                ]
                            },
                            blocks: [
                                {
                                    type: "text",
                                    content: "**Support Description**\nThis will be shown in the message for each ticket"
                                },
                                {
                                    type: "input",
                                    content: {
                                        id: "description",
                                        expanded: true,
                                        placeholder: "Support Description"
                                    }
                                }
                            ]
                        }
                    },
                    {
                        type: "text",
                        content: `<@${membershipId}>`,
                    },
                ],
            }),
        })
        if (!messageRes.ok) {
            console.error("Could not send support setup message", messageRes.status)
            return res.status(502).json({ error: "Could not send support setup message" })
        }

        config.channels[channelId] = { description: "", messageId: "", closed: false, catagories: [] }
        await saveConfig()
        return res.status(200).json({ received: true })
    } catch (error) {
        console.error("Support mention webhook failed", error)
        return res.status(502).json({ error: "Support setup failed" })
    }
})

app.post("/webhook/open-ticket", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")

    const content = req.body?.content
    const archiveAction = typeof content?.actionId === "string"
        ? content.actionId.match(/^supportticket\.archive:(.+)$/)
        : null
    const closeAction = typeof content?.actionId === "string"
        ? content.actionId.match(/^supportticket\.close:(.+)$/)
        : null

    if (archiveAction) {
        const ticket = config.tickets[archiveAction[1]]
        if (!ticket || !ticket.resolved) return res.status(404).json({ error: "Closed ticket not found" })
        if (content?.membershipId !== ticket.createdBy) {
            return res.status(403).json({ error: "Only the ticket creator can archive this channel" })
        }

        try {
            const archiveRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(ticket.supportChannelId)}/subchannels/${encodeURIComponent(ticket.channel)}`, {
                method: "PATCH",
                headers: requestHeaders,
                body: JSON.stringify({ archived: true }),
            })
            if (!archiveRes.ok) {
                console.error("Could not archive ticket channel", archiveRes.status, await archiveRes.text())
                return res.status(502).json({ error: "Could not archive ticket channel" })
            }
            return res.status(200).json({ received: true })
        } catch (error) {
            console.error("Could not archive ticket channel", error)
            return res.status(502).json({ error: "Could not archive ticket channel" })
        }
    }

    if (closeAction) {
        const ticketId = closeAction[1]
        const ticket = config.tickets[ticketId]
        if (!ticket) return res.status(404).json({ error: "Ticket not found" })
        if (ticket.resolved) return res.status(200).json({ received: true })

        try {
            const closeMessageRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(ticket.channel)}/messages`, {
                method: "POST",
                headers: requestHeaders,
                body: JSON.stringify({
                    blocks: [
                        {
                            type: "text",
                            content: `✅ Ticket closed${typeof content.membershipId === "string" ? ` by <@${content.membershipId}>` : ""}.`,
                        },
                        {
                            type: "buttonrow",
                            content: {
                                buttons: [{
                                    label: "📦 Archive channel",
                                    type: "primary",
                                    id: `supportticket.archive:${ticketId}`,
                                    action: { type: "webhookaction" },
                                }],
                            },
                        },
                    ],
                }),
            })
            if (!closeMessageRes.ok) {
                console.error("Could not send ticket close message", closeMessageRes.status, await closeMessageRes.text())
                return res.status(502).json({ error: "Could not send ticket close message" })
            }

            ticket.resolved = true
            await saveConfig()
            return res.status(200).json({ received: true })
        } catch (error) {
            console.error("Could not close ticket", error)
            return res.status(502).json({ error: "Could not close ticket" })
        }
    }

    const actionId = typeof content?.actionId === "string"
        ? content.actionId.match(/^supportticket\.open:(.+)$/)
        : null
    const supportChannelId = actionId?.[1]
    const membershipId = content?.membershipId
    const title = content?.includeValues?.title
    const description = content?.includeValues?.description
    const catagoryName = content?.includeValues?.catagory

    if (
        !supportChannelId || !config.channels[supportChannelId] ||
        typeof membershipId !== "string" ||
        typeof title !== "string" || !title.trim() ||
        typeof description !== "string" ||
        typeof catagoryName !== "string"
    ) {
        return res.status(400).json({ error: "Unexpected action" })
    }

    const supportChannel = config.channels[supportChannelId]
    const category = supportChannel.catagories.find((item) => item.name === catagoryName)
    if (!category) return res.status(400).json({ error: "Unknown support category" })

    try {
        const titleSlug = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 55) || "ticket"
        const subchannelRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(supportChannelId)}/subchannels`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({
                name: `${titleSlug}-ticket-${Date.now().toString(36)}`,
                visibility: "PRIVATE",
            }),
        })
        if (!subchannelRes.ok) {
            console.error("Could not create ticket channel", subchannelRes.status, await subchannelRes.text())
            return res.status(502).json({ error: "Could not create ticket channel" })
        }

        const { channel: ticketChannel } = await subchannelRes.json() as { channel: { id: string } }
        if (!ticketChannel?.id) return res.status(502).json({ error: "Invalid ticket channel response" })

        const memberIds = [...new Set([membershipId, ...category.linkedUsers])]
        for (const memberId of memberIds) {
            const addMemberRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(ticketChannel.id)}/members`, {
                method: "POST",
                headers: requestHeaders,
                body: JSON.stringify({ memberId }),
            })
            if (!addMemberRes.ok) {
                console.error("Could not add ticket channel member", memberId, addMemberRes.status, await addMemberRes.text())
                return res.status(502).json({ error: "Could not add ticket channel members" })
            }
        }

        const ticketId = randomUUID()
        const messageRes = await fetch(`${process.env.BASE_URL}/api/v1/channels/${encodeURIComponent(ticketChannel.id)}/messages`, {
            method: "POST",
            headers: requestHeaders,
            body: JSON.stringify({ blocks: [
                { type: "text", content: `🎫 **Support Ticket**\n**Name:** ${title.trim()}\n**Category:** ${catagoryName}\n\n**Description**\n${description}` },
                { type: "text", content: "**Support information**\n" + config.channels[supportChannelId].description },
                { type: "separator" },
                { type: "text", content: "If your question has been answered, you can close it below" },
                {
                    type: "buttonrow",
                    content: {
                        buttons: [
                            {
                                label: "✅ Close",
                                type: "primary",
                                id: `supportticket.close:${ticketId}`,
                                action: {
                                    type: "webhookaction",
                                }
                            }
                        ]
                    }
                },
                { type: "text", content: "Ticket opened by <@" + membershipId + ">" },
                { type: "text", content: `Ticket assigned to ${category.linkedUsers.map((userId) => `<@${userId}>`).join(", ")}` }
            ] }),
        })
        if (!messageRes.ok) {
            console.error("Could not send initial ticket channel message", messageRes.status, await messageRes.text())
            return res.status(502).json({ error: "Could not send initial ticket channel message" })
        }

        config.tickets[ticketId] = {
            createdBy: membershipId,
            createdAt: new Date().toISOString(),
            title: title.trim(),
            description,
            catagory: catagoryName,
            assignedTo: category.linkedUsers.join(","),
            channel: ticketChannel.id,
            supportChannelId,
            resolved: false,
        }
        await saveConfig()
        return res.status(200).json({ received: true, ticketId, channelId: ticketChannel.id })
    } catch (error) {
        console.error("Open ticket webhook failed", error)
        return res.status(502).json({ error: "Could not create ticket" })
    }
})

app.post("/webhook/mention-reply", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    console.log(req.body)
    res.status(200).json({recieved: true})
})

app.post("/webhook/apphome-load", async (req, res) => {
    if (req.headers["x-clatter-webhook-secret"] !== process.env.WEBHOOK_SECRET) return res.status(401).send("Unauthorised")
    const content = req.body?.content
    const membershipId = content && getMembershipId(content)
    const yourTickets = Object.entries(config.tickets).filter(([, ticket]) =>
        ticket.createdBy === membershipId && !ticket.resolved
    )
    const assignedTickets = membershipId
        ? Object.entries(config.tickets).filter(([, ticket]) => {
            if (ticket.resolved) return false
            const supportChannel = config.channels[ticket.supportChannelId]
            const category = supportChannel?.catagories.find(
                (item) => item.name === ticket.catagory
            )
            return category?.linkedUsers.includes(membershipId) ?? false
        })
        : []
    res.status(200).json({recieved: true, blocks: [
        {
            type: "text",
            content: "🙋 **Support App**"
        },
        {
            type: "separator"
        },
        {
            type: "columns_2",
            content: {
                blocksLeft: [
                    {
                        type: "text",
                        content: "🎫 **Your Tickets**"
                    },
                    ...(yourTickets.length > 0
                        ? yourTickets.map(([, ticket]) => ({
                            type: "container",
                            content: {
                                blocks: [
                                    {
                                        type: "text",
                                        content: `🎫 **${ticket.title}** · ${ticket.catagory}\n${ticket.description}\nOpened by <@${ticket.createdBy}>`,
                                    },
                                    {
                                        type: "buttonrow",
                                        content: {
                                            buttons: [
                                                {
                                                    label: "#️⃣ Open Ticket",
                                                    action: {
                                                        type: "navigatechannel",
                                                        channelId: ticket.channel
                                                    }
                                                }
                                            ]
                                        }
                                    }
                                ],
                            },
                        }))
                        : [{
                            type: "text",
                            content: "You don't have any open tickets yet",
                        }])
                ],
                blocksRight: [
                    {
                        type: "text",
                        content: "➡️ **Assigned to you**"
                    },
                    ...(assignedTickets.length > 0
                        ? assignedTickets.map(([, ticket]) => ({
                            type: "container",
                            content: {
                                blocks: [
                                    {
                                        type: "text",
                                        content: `🎫 **${ticket.title}** · ${ticket.catagory}\n${ticket.description}\nOpened by <@${ticket.createdBy}>`,
                                    },
                                    {
                                        type: "buttonrow",
                                        content: {
                                            buttons: [
                                                {
                                                    label: "#️⃣ Open Ticket",
                                                    action: {
                                                        type: "navigatechannel",
                                                        channelId: ticket.channel
                                                    }
                                                }
                                            ]
                                        }
                                    }
                                ],
                            },
                        }))
                        : [{
                            type: "text",
                            content: "You don't have any tickets assigned to you yet",
                        }])
                ]
            }
        },
        {
            type: "separator"
        },
        {
            type: "text",
            content: "**How to set up**\nTo set up Support App in a channel, invite the support bot, make it a channel manager, and then mention in in a message. it will send you a direct message to complete setup"
        },
    ]})
})

app.listen(3020)
