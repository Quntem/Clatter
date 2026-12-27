"use client"

import { trpc } from "@/lib/trpc"
import { MessageMarkdown } from "@/components/client/MessageMarkdown"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Textarea } from "@workspace/ui/components/textarea"
import { useState, type Dispatch, type SetStateAction } from "react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { CheckIcon, XIcon } from "lucide-react"
import { Separator } from "@workspace/ui/components/separator"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import { useParams, useRouter } from "next/navigation"

type BlockAction = {
  type?: string
  includeValues?: string[]
  channelId?: string
  url?: string
}

type MessageBlock = {
  type: string
  content?:
    | string
    | {
        buttons?: {
          label: string
          type?: string
          id?: string
          action?: BlockAction
        }[]
        action?: BlockAction
        options?: { label: string; value: string }[]
        onChange?: { type?: string }
        id?: string
        actionId?: string
        placeholder?: string
        src?: string
        caption?: string
        expanded?: boolean
        buttonLabel?: string
        label?: string
        title?: string
        description?: string
        submittable?: boolean
        blocks?: MessageBlock[]
        blocksLeft?: MessageBlock[]
        blocksRight?: MessageBlock[]
        align?: "start" | "center" | "end"
        expandSide?: "left" | "right"
        expandColumns?: 3 | 4
      }
}

export function MessageBlocks({
  blocks,
  messageId,
  channelId,
  mentions,
  viewerId,
  memberNames,
  blockValues: providedBlockValues,
  onBlockValuesChange,
  appHome = false,
  onAppHomeBlocks,
}: {
  blocks: MessageBlock[]
  messageId: string
  channelId: string
  mentions?: string[]
  viewerId?: string
  memberNames: Map<string, string>
  blockValues?: Record<string, string>
  onBlockValuesChange?: Dispatch<SetStateAction<Record<string, string>>>
  appHome?: boolean
  onAppHomeBlocks?: (blocks: MessageBlock[]) => void
}) {
  const messageAction = trpc.channel.messageAction.useMutation()
  const router = useRouter()
  const params = useParams()
  const appHomeAction = trpc.channel.appHomeAction.useMutation({
    onSuccess: (result) => {
      if (result.blocks) onAppHomeBlocks?.(result.blocks as MessageBlock[])
    },
  })
  const [localBlockValues, setLocalBlockValues] = useState<
    Record<string, string>
  >({})
  const blockValues = providedBlockValues ?? localBlockValues
  const setBlockValues = onBlockValuesChange ?? setLocalBlockValues

  return (
    <>
      {blocks.map((block, index) => {
        const edgePadding = [
          index === 0 && block.type !== "text" ? "pt-1" : "",
          index === blocks.length - 1 && block.type !== "text" ? "pb-1" : "",
        ]
          .filter(Boolean)
          .join(" ")

        if (block.type === "columns_2") {
          const content =
            typeof block.content === "object" && block.content !== null
              ? block.content
              : {}
          const alignmentClass =
            content.align === "center"
              ? "items-center"
              : content.align === "end"
                ? "items-end"
                : "items-start"
          const expandedTracks = (content.expandColumns ?? 3) - 1
          const gridTemplateColumns =
            content.expandSide === "left"
              ? `${expandedTracks}fr 1fr`
              : content.expandSide === "right"
                ? `1fr ${expandedTracks}fr`
                : "1fr 1fr"
          return (
            <div
              key={index}
              className={`grid w-full min-w-0 gap-2 ${alignmentClass} ${edgePadding}`}
              style={{ gridTemplateColumns }}
            >
              <div className="min-w-0 flex flex-col gap-2">
                <MessageBlocks
                  blocks={content.blocksLeft ?? []}
                  messageId={messageId}
                  channelId={channelId}
                  mentions={mentions}
                  viewerId={viewerId}
                  memberNames={memberNames}
                  appHome={appHome}
                  onAppHomeBlocks={onAppHomeBlocks}
                />
              </div>
              <div className="min-w-0 flex flex-col gap-2">
                <MessageBlocks
                  blocks={content.blocksRight ?? []}
                  messageId={messageId}
                  channelId={channelId}
                  mentions={mentions}
                  viewerId={viewerId}
                  memberNames={memberNames}
                  appHome={appHome}
                  onAppHomeBlocks={onAppHomeBlocks}
                />
              </div>
            </div>
          )
        }

        if (block.type === "container") {
          const content =
            typeof block.content === "object" && block.content !== null
              ? block.content
              : {}
          return (
            <div key={index} className="min-w-0 rounded-md border p-3 flex flex-col gap-2">
              <MessageBlocks
                blocks={content.blocks ?? []}
                messageId={messageId}
                channelId={channelId}
                mentions={mentions}
                viewerId={viewerId}
                memberNames={memberNames}
                blockValues={blockValues}
                onBlockValuesChange={setBlockValues}
                appHome={appHome}
                onAppHomeBlocks={onAppHomeBlocks}
              />
            </div>
          )
        }

        if (block.type === "text") {
          return (
            <div key={index} className="wrap-break-word">
              <MessageMarkdown
                text={trimBlankLines(
                  typeof block.content === "string" ? block.content : ""
                )}
                mentions={mentions}
                viewerId={viewerId}
                memberNames={memberNames}
                renderAllMentions={appHome}
              />
            </div>
          )
        }

        if (block.type === "image") {
          const imageContent =
            typeof block.content === "object" && block.content !== null
              ? block.content
              : {}
          return (
            <div key={index} className="wrap-break-word flex flex-col gap-1">
              <Dialog>
                <DialogTrigger nativeButton={false} render={<img className="rounded-md border-1 max-h-[400px] w-fit" src={imageContent.src || ""} />} />
                <DialogContent className="max-w-[75dvw] w-[75dvw] min-w-[75dvw] h-[75dvh] bg-black p-0 border-0 place-items-center overflow-hidden">
                  <img className="block min-w-0 min-h-0 w-full h-full max-w-full max-h-full object-contain" src={imageContent.src || ""} />
                  <div className="bg-black/50 text-white p-4 py-2 rounded-md bottom-4 left-4 absolute">
                    {imageContent.caption || ""}
                  </div>
                </DialogContent>
              </Dialog>
              <div className="text-muted-foreground text-sm">{imageContent.caption || ""}</div>
            </div>
          )
        }

        if (block.type === "separator") {
          return (
            <div key={index} className={edgePadding}>
              <Separator />
            </div>
          )
        }

        if (block.type === "buttonrow") {
          const buttons =
            typeof block.content === "object" && block.content !== null
              ? (block.content.buttons ?? [])
              : []
          return (
            <div
              key={index}
              className={`flex flex-row items-center gap-2 wrap-break-word ${edgePadding}`}
            >
              {buttons.map((button, buttonIndex) => {
                const hasWebhookAction = Boolean(
                  button.id && button.action?.type === "webhookaction"
                )
                const isNavigateChannel =
                  button.action?.type === "navigatechannel" &&
                  typeof button.action.channelId === "string"
                const isOpenLink =
                  button.action?.type === "openlink" &&
                  typeof button.action.url === "string" &&
                  ["http:", "https:"].includes(
                    (() => {
                      try {
                        return new URL(button.action.url!).protocol
                      } catch {
                        return ""
                      }
                    })()
                  )
                const isSupportedAction =
                  Boolean(hasWebhookAction || isNavigateChannel || isOpenLink)
                return (
                  <Button
                    key={button.id ?? buttonIndex}
                    variant={button.type === "primary" ? "default" : "outline"}
                    size="sm"
                    disabled={
                      !isSupportedAction ||
                      (hasWebhookAction && appHome
                        ? appHomeAction.isPending
                        : hasWebhookAction && messageAction.isPending)
                    }
                    onClick={(event) => {
                      event.stopPropagation()
                      if (isNavigateChannel) {
                        const workspaceSlug = params.workspaceslug
                        if (typeof workspaceSlug === "string") {
                          router.push(
                            `/client/${encodeURIComponent(workspaceSlug)}/channel/${encodeURIComponent(button.action!.channelId!)}`
                          )
                        }
                        return
                      }
                      if (isOpenLink) {
                        window.open(
                          button.action!.url,
                          "_blank",
                          "noopener,noreferrer"
                        )
                        return
                      }
                      if (!hasWebhookAction) return
                      const includeValues = Object.fromEntries(
                        (button.action?.includeValues ?? [])
                          .filter((id): id is string => typeof id === "string")
                          .flatMap((id) => {
                            const valueBlockIndex = blocks.findIndex(
                              (candidate) => {
                                if (
                                  (candidate.type !== "select" &&
                                    candidate.type !== "input") ||
                                  typeof candidate.content !== "object" ||
                                  candidate.content === null
                                )
                                  return false
                                const valueContent = candidate.content
                                return (
                                  (candidate.type === "select"
                                    ? (valueContent.actionId ?? valueContent.id)
                                    : valueContent.id) === id
                                )
                              }
                            )
                            if (valueBlockIndex < 0) return []
                            const valueBlock = blocks[valueBlockIndex]
                            if (!valueBlock) return []
                            const valueContent = valueBlock.content
                            if (typeof valueContent !== "object" || valueContent === null) return []
                            const value =
                              valueBlock.type === "input"
                                ? (blockValues[
                                    `${messageId}:${valueBlockIndex}`
                                  ] ?? "")
                                : blockValues[`${messageId}:${valueBlockIndex}`]
                            return value !== undefined ? [[id, value]] : []
                          })
                      )
                      if (appHome) {
                        appHomeAction.mutate({
                          channelId,
                          blockType: "buttonrow",
                          actionId: button.id!,
                          includeValues,
                        })
                      } else {
                        messageAction.mutate({
                          channelId,
                          messageId,
                          blockIndex: index,
                          actionId: button.id!,
                          includeValues,
                        })
                      }
                    }}
                  >
                    {button.label}
                  </Button>
                )
              })}
            </div>
          )
        }

        if (block.type === "select") {
          const options =
            typeof block.content === "object" && block.content !== null
              ? (block.content.options ?? [])
              : []
          const content =
            typeof block.content === "object" && block.content !== null
              ? block.content
              : {}
          const selectedValue = blockValues[`${messageId}:${index}`]
          const selectedLabel = options.find(
            (option) => option.value === selectedValue
          )?.label
          return (
            <div
              key={index}
              className={`flex w-full min-w-0 flex-row items-center gap-2 wrap-break-word ${edgePadding}`}
            >
              <Field className="min-w-0">
                {content.label && (
                  <FieldLabel>{content.label}</FieldLabel>
                )}
                <Select
                  value={selectedValue ?? null}
                  onValueChange={(value: string | null) => {
                    if (value) {
                      setBlockValues((current) => ({
                        ...current,
                        [`${messageId}:${index}`]: value,
                      }))
                    }
                    if (
                      value &&
                      typeof block.content === "object" &&
                      block.content !== null &&
                      (block.content.onChange?.type === "webhookaction" ||
                        block.content.onChange?.type === "webhookation")
                    ) {
                      if (appHome) {
                        const actionId =
                          block.content.actionId ?? block.content.id
                        appHomeAction.mutate({
                          channelId,
                          blockType: "select",
                          ...(actionId ? { actionId } : {}),
                          value,
                        })
                      } else {
                        messageAction.mutate({
                          channelId,
                          messageId,
                          blockIndex: index,
                          value,
                        })
                      }
                    }
                  }}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue
                      placeholder="Select an option"
                      className="w-full"
                    >
                      {selectedLabel ?? "Select an option"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          )
        }

        if (block.type === "input") {
          const content =
            typeof block.content === "object" && block.content !== null
              ? block.content
              : {}
          const BlockInput = content.expanded ? Textarea : Input
          return (
            <div key={index} className={edgePadding}>
              <Field>
                {content.label && (
                  <FieldLabel>{content.label}</FieldLabel>
                )}
                <BlockInput
                  id={content.id}
                  className={content.expanded ? "min-h-[100px]" : undefined}
                  placeholder={content.placeholder}
                  value={blockValues[`${messageId}:${index}`] ?? ""}
                  onChange={(event) =>
                    setBlockValues((current) => ({
                      ...current,
                      [`${messageId}:${index}`]: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>
          )
        }

        if (block.type === "dialog") {
          return (
            <div key={index} className={edgePadding}>
              <DialogBlock
                block={block}
                blockIndex={index}
                blocks={
                  typeof block.content === "object" && block.content !== null
                    ? (block.content.blocks ?? [])
                    : []
                }
                messageId={messageId}
                channelId={channelId}
                mentions={mentions}
                viewerId={viewerId}
                memberNames={memberNames}
                appHome={appHome}
                onAppHomeBlocks={onAppHomeBlocks}
              />
            </div>
          )
        }
        return null
      })}
    </>
  )
}

function trimBlankLines(text: string) {
  return text.replace(/^(?:\s*\n)+|(?:\n\s*)+$/g, "")
}

function DialogBlock({
  block,
  blockIndex,
  blocks,
  messageId,
  channelId,
  mentions,
  viewerId,
  memberNames,
  appHome,
  onAppHomeBlocks,
}: {
  block: MessageBlock
  blockIndex: number
  blocks: MessageBlock[]
  messageId: string
  channelId: string
  mentions?: string[]
  viewerId?: string
  memberNames: Map<string, string>
  appHome: boolean
  onAppHomeBlocks?: (blocks: MessageBlock[]) => void
}) {
  const messageAction = trpc.channel.messageAction.useMutation()
  const appHomeAction = trpc.channel.appHomeAction.useMutation({
    onSuccess: (result) => {
      if (result.blocks) onAppHomeBlocks?.(result.blocks as MessageBlock[])
    },
  })
  const [blockValues, setBlockValues] = useState<Record<string, string>>({})
  const content =
    typeof block.content === "object" && block.content !== null
      ? block.content
      : {}

  return (
    <div className="">
      <Dialog>
        <DialogTrigger
          render={<Button size="sm">{content.buttonLabel ?? "Open"}</Button>}
        />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{content.title ?? "Details"}</DialogTitle>
            {content.description && (
              <DialogDescription>{content.description}</DialogDescription>
            )}
          </DialogHeader>
          {content.blocks && (
            <div className="flex flex-col gap-0 gap-2">
              <MessageBlocks
                blocks={content.blocks}
                messageId={messageId}
                channelId={channelId}
                mentions={mentions}
                viewerId={viewerId}
                memberNames={memberNames}
                blockValues={blockValues}
                onBlockValuesChange={setBlockValues}
                appHome={appHome}
                onAppHomeBlocks={onAppHomeBlocks}
              />
            </div>
          )}
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline">
                  <XIcon />
                  Cancel
                </Button>
              }
            />
            {content.submittable && (
              <DialogClose
                render={
                  <Button
                    disabled={
                      content.action?.type === "webhookaction" &&
                      (appHome
                        ? appHomeAction.isPending
                        : messageAction.isPending)
                    }
                    onClick={(event) => {
                      event.stopPropagation()
                      if (
                        !content.id ||
                        content.action?.type !== "webhookaction"
                      ) {
                        return
                      }
                      const includeValues = getIncludeValues(
                        content.action.includeValues ?? [],
                        blocks,
                        messageId,
                        blockValues
                      )
                      if (appHome) {
                        appHomeAction.mutate({
                          channelId,
                          blockType: "dialog",
                          actionId: content.id,
                          includeValues,
                        })
                      } else {
                        messageAction.mutate({
                          channelId,
                          messageId,
                          blockIndex,
                          actionId: content.id,
                          includeValues,
                        })
                      }
                    }}
                  >
                    <CheckIcon />
                    Submit
                  </Button>
                }
              />
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function getIncludeValues(
  ids: string[],
  blocks: MessageBlock[],
  messageId: string,
  blockValues: Record<string, string>
) {
  return Object.fromEntries(
    ids.flatMap((id) => {
      const valueBlockIndex = blocks.findIndex((block) => {
        if (
          (block.type !== "select" && block.type !== "input") ||
          typeof block.content !== "object" ||
          block.content === null
        ) {
          return false
        }
        return (
          (block.type === "select"
            ? (block.content.actionId ?? block.content.id)
            : block.content.id) === id
        )
      })
      if (valueBlockIndex < 0) return []
      const valueBlock = blocks[valueBlockIndex]
      if (!valueBlock) return []
      const valueContent = valueBlock.content
      if (typeof valueContent !== "object" || valueContent === null) return []
      const value =
        valueBlock.type === "input"
          ? (blockValues[`${messageId}:${valueBlockIndex}`] ?? "")
          : blockValues[`${messageId}:${valueBlockIndex}`]
      return value !== undefined ? [[id, value]] : []
    })
  )
}
