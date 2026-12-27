"use client"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@workspace/ui/components/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { Separator } from "@workspace/ui/components/separator"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import {
  EmojiPicker,
  EmojiPickerContent,
  EmojiPickerFooter,
  EmojiPickerSearch,
} from "@workspace/ui/components/ui/emoji-picker"
import {
  Bold,
  BookmarkIcon,
  BookmarkOffIcon,
  BotIcon,
  Code,
  CornerUpLeft,
  Eye,
  Heading,
  ImageIcon,
  Italic,
  LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  PaperclipIcon,
  PencilIcon,
  Pin,
  PinOff,
  PlusCircleIcon,
  PlusIcon,
  Quote,
  ReplyIcon,
  SaveIcon,
  Send,
  SeparatorVertical,
  SmileIcon,
  SmilePlus,
  SquareCode,
  SquareDashed,
  SquareDashedX,
  Strikethrough,
  Table,
  Trash2,
  User,
  X,
  XIcon,
} from "lucide-react"

import Link from "next/link"
import React, {
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { useChannel, useMembership, useWorkspace } from "@/lib/queries"
import { setLastChannel } from "@/lib/lastChannel"
import { formatClock, formatMessageTime, useNow } from "@/lib/time"
import { cn } from "@workspace/ui/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { truncateTitle, usePageTitle } from "@/lib/pageTitle"
import { LIMITS } from "@workspace/backend/limits"
import {
  decodeEmoji,
  DEFAULT_REACTIONS,
  encodeEmoji,
  recordReaction,
  topReactions,
} from "@/lib/reactionUsage"
import { Channel } from "@workspace/backend/generated/prisma/client"
import { MessageBlocks } from "@/components/client/MessageBlocks"
import posthog from "posthog-js"
import { capture } from "@/components/client/posthog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string; channelid: string }>
}) {
  const { workspaceslug, channelid } = use(params)
  const isMobile = useIsMobile()
  const workspace = useWorkspace(workspaceslug)
  const membership = useMembership(workspace.data?.id)
  const channel = useChannel(channelid)
  const ready =
    !!workspace.data &&
    !!channel.data &&
    !workspace.isPlaceholderData &&
    !channel.isPlaceholderData
  const isMember =
    ready &&
    (channel.data?.visibility === "DIRECT" ||
      !!workspace.data?.channels.some((item) => item.id === channel.data?.id) ||
      !!channel.data?.members.some((m) => m.userId === membership.data?.id))
  const [liveMessages, setLiveMessages] = useState<MessageView[]>([])
  const [olderMessages, setOlderMessages] = useState<MessageView[]>([])
  const [olderExhausted, setOlderExhausted] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [inputContent, setInputContent] = useState("")
  const [editingMessage, setEditingMessage] = useState<MessageView | null>(null)
  const channelMessages = channel.data?.messages
  const channelLoaded = !!channel.data
  useEffect(() => {
    if (channelLoaded) setLastChannel(workspaceslug, channelid)
  }, [channelLoaded, workspaceslug, channelid])
  const messages = useMemo(() => {
    const fetched = (channelMessages ?? []) as MessageView[]
    return channel.isPlaceholderData
      ? []
      : sortMessages([...olderMessages, ...liveMessages, ...fetched])
  }, [channelMessages, channel.isPlaceholderData, liveMessages, olderMessages])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const selectedMessages = useMemo(
    () => messages.filter((item) => selectedIds.has(item.id)),
    [messages, selectedIds]
  )
  const [pendingDelete, setPendingDelete] = useState<MessageView[]>([])
  const utils = trpc.useUtils()
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const scrolledChannel = useRef(channelid)
  useLayoutEffect(() => {
    if (scrolledChannel.current !== channelid) {
      scrolledChannel.current = channelid
      stickToBottom.current = true
    }
    const el = scrollRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages.length, channelid, ready])
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      if (stickToBottom.current) el.scrollTop = el.scrollHeight
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const [replyingTo, setReplyingTo] = useState<MessageView | null>(null)
  const hasMoreOlder = !olderExhausted && !!channel.data?.hasMoreMessages
  const pendingScrollRestore = useRef<{ height: number; top: number } | null>(
    null
  )
  const loadOlder = async () => {
    const oldest = messages[0]
    if (!oldest || loadingOlder || !hasMoreOlder) return
    const requestedFor = channelid
    setLoadingOlder(true)
    try {
      const res = await utils.channel.messagesBefore.fetch({
        channelId: requestedFor,
        beforeId: oldest.id,
      })
      const el = scrollRef.current
      if (!el || scrolledChannel.current !== requestedFor) return
      pendingScrollRestore.current = {
        height: el.scrollHeight,
        top: el.scrollTop,
      }
      setOlderMessages((current) => [
        ...(res.messages as MessageView[]),
        ...current,
      ])
      if (!res.hasMore) setOlderExhausted(true)
    } catch (err) {
      console.error("load older failed:", err)
    } finally {
      setLoadingOlder(false)
    }
  }
  useLayoutEffect(() => {
    const restore = pendingScrollRestore.current
    const el = scrollRef.current
    if (!restore || !el) return
    pendingScrollRestore.current = null
    el.scrollTop = el.scrollHeight - restore.height + restore.top
  }, [olderMessages])
  const [repliesOpen, setRepliesOpen] = useState(false)
  const [replyMessageId, setReplyMessageId] = useState<string | null>(null)
  const [threadInput, setThreadInput] = useState("")
  const [repliesPanelSlot, setRepliesPanelSlot] = useState<HTMLElement | null>(
    null
  )
  useEffect(() => {
    setRepliesPanelSlot(document.getElementById("channel-replies-panel-slot"))
  }, [])
  useEffect(() => {
    setRepliesOpen(false)
    setReplyMessageId(null)
    setThreadInput("")
    setOlderMessages([])
    setOlderExhausted(false)
  }, [channelid])
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [mentionQuery, setMentionQuery] = useState<{
    start: number
    text: string
  } | null>(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  const [pendingMentions, setPendingMentions] = useState<
    { id: string; name: string }[]
  >([])
  const memberNames = useMemo(
    () =>
      new Map(
        (channel.data?.members ?? []).map(
          (m) => [m.userId, m.membership.name] as const
        )
      ),
    [channel.data?.members]
  )
  const memberMembershipIds = useMemo(
    () =>
      new Map(
        (channel.data?.members ?? []).map(
          (m) => [m.userId, m.membership.id] as const
        )
      ),
    [channel.data?.members]
  )

  const mentionOptions = useMemo(() => {
    if (!mentionQuery) return []
    const q = mentionQuery.text.toLowerCase()
    return (channel.data?.members ?? [])
      .filter((m) => m.membership.name.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(!a.membership.name.toLowerCase().startsWith(q)) -
          Number(!b.membership.name.toLowerCase().startsWith(q))
      )
      .slice(0, 6)
  }, [mentionQuery, channel.data?.members])
  useEffect(() => {
    setPendingMentions([])
    setMentionQuery(null)
  }, [channelid])
  const wrapSelection = (marker: string, close = marker) => {
    const el = inputRef.current
    if (!el) return
    const { selectionStart: start, selectionEnd: end } = el
    setInputContent(
      inputContent.slice(0, start) +
        marker +
        inputContent.slice(start, end) +
        close +
        inputContent.slice(end)
    )
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + marker.length, end + marker.length)
    })
  }
  const linkSelection = () => {
    const el = inputRef.current
    if (!el) return
    const { selectionStart: start, selectionEnd: end } = el
    const label = inputContent.slice(start, end) || "text"
    setInputContent(
      inputContent.slice(0, start) + `[${label}](url)` + inputContent.slice(end)
    )
    requestAnimationFrame(() => {
      el.focus()
      const urlStart = start + label.length + 3
      el.setSelectionRange(urlStart, urlStart + 3)
    })
  }
  const prefixLines = (prefix: string) => {
    const el = inputRef.current
    if (!el) return
    const { selectionStart: start, selectionEnd: end } = el
    const lineStart = inputContent.slice(0, start).lastIndexOf("\n") + 1
    const lines = inputContent.slice(lineStart, end).split("\n")
    setInputContent(
      inputContent.slice(0, lineStart) +
        lines.map((line) => prefix + line).join("\n") +
        inputContent.slice(end)
    )
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(
        start + prefix.length,
        end + prefix.length * lines.length
      )
    })
  }
  const setHeading = (level: number) => {
    const el = inputRef.current
    if (!el) return
    const lineStart =
      inputContent.slice(0, el.selectionStart).lastIndexOf("\n") + 1
    const nl = inputContent.indexOf("\n", lineStart)
    const lineEnd = nl === -1 ? inputContent.length : nl
    const line = inputContent.slice(lineStart, lineEnd)
    const existing = /^(#{1,6}) /.exec(line)
    const text = existing ? line.slice(existing[0].length) : line
    const next =
      existing?.[1]?.length === level ? text : "#".repeat(level) + " " + text
    setInputContent(
      inputContent.slice(0, lineStart) + next + inputContent.slice(lineEnd)
    )
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(lineStart + next.length, lineStart + next.length)
    })
  }
  const insertBlock = (block: string, highlight?: string) => {
    const el = inputRef.current
    if (!el) return
    const before = inputContent.slice(0, el.selectionEnd)
    const lead = !before
      ? ""
      : before.endsWith("\n\n")
        ? ""
        : before.endsWith("\n")
          ? "\n"
          : "\n\n"
    const at = before.length + lead.length
    setInputContent(
      before + lead + block + "\n\n" + inputContent.slice(el.selectionEnd)
    )
    requestAnimationFrame(() => {
      el.focus()
      const from = highlight
        ? at + block.indexOf(highlight)
        : at + block.length + 2
      el.setSelectionRange(from, highlight ? from + highlight.length : from)
    })
  }
  const pickMention = (member: (typeof mentionOptions)[number]) => {
    if (!mentionQuery) return
    const caret = inputRef.current?.selectionStart ?? inputContent.length
    const before = inputContent.slice(0, mentionQuery.start)
    const insert = `@${member.membership.name} `
    setInputContent(before + insert + inputContent.slice(caret))
    setPendingMentions((current) =>
      current.some((item) => item.id === member.userId)
        ? current
        : [...current, { id: member.userId, name: member.membership.name }]
    )
    setMentionQuery(null)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(
        before.length + insert.length,
        before.length + insert.length
      )
    })
  }
  const markRead = trpc.channel.markRead.useMutation({
    onSuccess: () => utils.channel.unreadCounts.invalidate(),
  })
  const readReceipts = isMember && !!channel.data?.workspace?.readReceipts
  const latestId = messages[messages.length - 1]?.id
  useEffect(() => setReplyingTo(null), [channelid])
  useEffect(() => {
    if (!isMember || !latestId || document.hidden) return
    markRead.mutate({ channelId: channelid })
  }, [isMember, latestId, channelid])
  useEffect(() => {
    if (!isMember) return
    const onVisible = () => {
      if (!document.hidden) markRead.mutate({ channelId: channelid })
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [isMember, channelid])
  const seenBy = useMemo(() => {
    const last = messages[messages.length - 1]
    if (!readReceipts || !last) return []
    const sent = new Date(last.createdAt).getTime()
    return (channel.data?.members ?? [])
      .filter(
        (m) =>
          m.userId !== last.sentById &&
          m.userId !== membership.data?.id &&
          m.lastReadAt &&
          new Date(m.lastReadAt).getTime() >= sent
      )
      .map((m) => m.membership.name)
  }, [messages, channel.data, readReceipts, membership.data?.id])
  const [anchorId, setAnchorId] = useState<string | null>(null)
  const clearSelection = () => {
    setSelectedIds(new Set())
    setAnchorId(null)
  }
  const deleteTargets = (id: string) =>
    selectedIds.has(id)
      ? selectedMessages
      : messages.filter((item) => item.id === id)
  const isModerator = !!membership.data && membership.data.role !== "MEMBER"
  const canDeleteFor = (id: string) =>
    isMember &&
    (isModerator ||
      deleteTargets(id).every((item) => item.sentById === membership.data?.id))
  const selectMessage = (id: string, ev: React.MouseEvent) => {
    if (window.getSelection()?.toString()) return
    const multi = ev.ctrlKey || ev.metaKey
    if (ev.shiftKey && anchorId) {
      const from = messages.findIndex((item) => item.id === anchorId)
      const to = messages.findIndex((item) => item.id === id)
      if (from !== -1 && to !== -1) {
        const [start, end] = from < to ? [from, to] : [to, from]
        setSelectedIds(
          new Set(messages.slice(start, end + 1).map((item) => item.id))
        )
        return
      }
    }
    setSelectedIds((current) => {
      const next = new Set(multi ? current : [])
      if (current.has(id) && (multi || current.size === 1)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
    setAnchorId(id)
  }
  const toggleMessage = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
    setAnchorId(id)
  }
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        clearSelection()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  })
  const channelTitle =
    !channel.data || channel.isPlaceholderData
      ? ""
      : channel.data.visibility !== "DIRECT" &&
          channel.data.visibility !== "APP"
        ? "#" + channel.data.name
        : (channel.data.members.filter(
            (item) => item.userId !== membership.data?.id
          )[0]?.membership.name ?? "")
  usePageTitle(truncateTitle(channelTitle), workspace.data?.name)
  const removeMessages = (ids: string[]) => {
    const removed = new Set(ids)
    const detach = <T extends { inReplyToId?: string | null }>(item: T) =>
      item.inReplyToId && removed.has(item.inReplyToId)
        ? { ...item, inReplyToId: null, inReplyTo: null }
        : item
    utils.channel.get.setData(
      { id: channelid },
      (old) =>
        old && {
          ...old,
          messages: old.messages
            .filter((item) => !removed.has(item.id))
            .map(detach),
        }
    )
    setLiveMessages((current) =>
      current.filter((item) => !removed.has(item.id)).map(detach)
    )
    setOlderMessages((current) =>
      current.filter((item) => !removed.has(item.id)).map(detach)
    )
    void utils.channel.thread.invalidate()
    setReplyingTo((current) =>
      current && removed.has(current.id) ? null : current
    )
    setSelectedIds(
      (current) => new Set([...current].filter((id) => !removed.has(id)))
    )
    setPendingDelete((current) =>
      current.filter((item) => !removed.has(item.id))
    )
  }
  const applyReactions = (
    messageId: string,
    reactions: Record<string, string[]>
  ) => {
    const patch = <T extends { id: string }>(item: T) =>
      item.id === messageId ? { ...item, reactions } : item
    utils.channel.get.setData(
      { id: channelid },
      (old) => old && { ...old, messages: old.messages.map(patch) }
    )
    setLiveMessages((current) => current.map(patch))
    setOlderMessages((current) => current.map(patch))
    void utils.channel.thread.invalidate()
  }
  const applyPinnedState = (messageId: string, pinned: boolean) => {
    const patch = <T extends { id: string }>(item: T) =>
      item.id === messageId ? { ...item, pinned } : item
    utils.channel.get.setData(
      { id: channelid },
      (old) => old && { ...old, messages: old.messages.map(patch) }
    )
    setLiveMessages((current) => current.map(patch))
    setOlderMessages((current) => current.map(patch))
    void utils.channel.thread.invalidate()
  }
  const toggleReactionMutation = trpc.channel.toggleReaction.useMutation({
    onSuccess: (res, vars) => applyReactions(vars.messageId, res.reactions),
    onError: (err) => console.error("reaction failed:", err.message),
  })
  const setMessagePinState = trpc.channel.setMessagePinState.useMutation({
    onSuccess: (message, variables) => {
      applyPinnedState(variables.messageId, message.pinned)
      void utils.channel.getPinnedMessages.invalidate({ channelId: channelid })
      void membership.refetch()
    },
  })
  const canPinMessages =
    !!membership.data &&
    channel.data?.members.some(
      (member) =>
        member.userId === membership.data?.id && member.role === "ADMIN"
    )
  const toggleMessagePin = (message: MessageView) => {
    if (!workspace.data?.id) return
    setMessagePinState.mutate({
      messageId: message.id,
      workspaceId: workspace.data.id,
      pinned: !message.pinned,
    })
  }
  const saveMessageMutation = trpc.channel.saveMessage.useMutation({
    onSuccess: () => membership.refetch(),
  })
  const deleteSavedMessageMutation = trpc.channel.deleteSavedMessage.useMutation({
    onSuccess: () => membership.refetch(),
  })
  const toggleSavedMessage = (messageId: string) => {
    const savedMessage = membership.data?.messageSaves.find(
      (save) => save.messageId === messageId
    )
    if (savedMessage) {
      deleteSavedMessageMutation.mutate({ saveId: savedMessage.id })
    } else if (workspace.data?.id) {
      saveMessageMutation.mutate({ messageId, workspaceId: workspace.data.id })
    }
  }
  const [quickReactions, setQuickReactions] = useState(DEFAULT_REACTIONS)
  useEffect(() => setQuickReactions(topReactions()), [])
  const react = (messageId: string, emoji: string) => {
    const workspaceId = workspace.data?.id
    if (!workspaceId) return
    toggleReactionMutation.mutate({
      workspaceId,
      channelId: channelid,
      messageId,
      emoji: encodeEmoji(emoji),
    })
    setQuickReactions(recordReaction(emoji))
  }
  const [typingIds, setTypingIds] = useState<string[]>([])
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const typingText = useMemo(() => {
    const names = typingIds.map((id) => memberNames.get(id) ?? "Someone")
    if (names.length === 0) return ""
    if (names.length === 1) return `${names[0]} is typing`
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing`
    return "Serveral people are typing"
  }, [typingIds, memberNames])

  const clearTyping = (id: string) => {
    clearTimeout(typingTimers.current.get(id))
    typingTimers.current.delete(id)
    setTypingIds((cur) => cur.filter((item) => item !== id))
  }
  const markTyping = (id: string) => {
    clearTimeout(typingTimers.current.get(id))
    typingTimers.current.set(
      id,
      setTimeout(() => clearTyping(id), 5000)
    )
    setTypingIds((cur) => (cur.includes(id) ? cur : [...cur, id]))
  }
  useEffect(() => {
    const timers = typingTimers.current
    return () => {
      timers.forEach(clearTimeout)
      timers.clear()
      setTypingIds([])
    }
  }, [channelid])

  const typingMutation = trpc.channel.typing.useMutation()
  const lastTypingSent = useRef(0)
  const notifyTyping = (value: string) => {
    if (!value.trim()) return
    const now = Date.now()
    if (now - lastTypingSent.current < 3000) return
    lastTypingSent.current = now
    typingMutation.mutate({ channelId: channelid })
  }

  const messagesListen = trpc.channel.listenMessages.useSubscription(
    { channelId: channelid },
    {
      onData: (event) => {
        if (event.type === "delete") {
          removeMessages(event.messageIds)
          const deletedReplies = new Map<string, number>()
          for (const parentId of event.replyToIds) {
            deletedReplies.set(
              parentId,
              (deletedReplies.get(parentId) ?? 0) + 1
            )
          }
          for (const [parentId, count] of deletedReplies) {
            utils.channel.get.setData({ id: channelid }, (old) =>
              old
                ? {
                    ...old,
                    messages: old.messages.map((message) =>
                      message.id === parentId
                        ? {
                            ...message,
                            _count: {
                              ...message._count,
                              replies: Math.max(
                                0,
                                (message._count?.replies ?? 0) - count
                              ),
                            },
                          }
                        : message
                    ),
                  }
                : old
            )
            setOlderMessages((current) =>
              current.map((message) =>
                message.id === parentId
                  ? {
                      ...message,
                      _count: {
                        ...message._count,
                        replies: Math.max(
                          0,
                          (message._count?.replies ?? 0) - count
                        ),
                      },
                    }
                  : message
              )
            )
          }
        } else if (event.type === "read") {
          utils.channel.get.setData(
            { id: channelid },
            (old) =>
              old && {
                ...old,
                members: old.members.map((m) =>
                  m.userId === event.membershipId
                    ? { ...m, lastReadAt: event.readAt }
                    : m
                ),
              }
          )
        } else if (event.type === "reaction") {
          applyReactions(event.messageId, event.reactions)
        } else if (event.type === "update") {
          const updated = event.message as MessageView
          utils.channel.get.setData({ id: channelid }, (old) => old && ({
            ...old,
            messages: old.messages.map((message) => message.id === updated.id ? { ...message, content: updated.content } : message),
          }))
          setLiveMessages((current) => current.map((message) => message.id === updated.id ? updated : message))
          setOlderMessages((current) => current.map((message) => message.id === updated.id ? updated : message))
        } else if (event.type === "typing") {
          if (event.membershipId !== membership.data?.id)
            markTyping(event.membershipId)
        } else {
          clearTyping(event.message.sentById)
          if (event.message.inReplyToId) {
            const parentId = event.message.inReplyToId
            utils.channel.get.setData({ id: channelid }, (old) =>
              old
                ? {
                    ...old,
                    messages: old.messages.map((message) =>
                      message.id === parentId
                        ? {
                            ...message,
                            _count: {
                              ...message._count,
                              replies: (message._count?.replies ?? 0) + 1,
                            },
                          }
                        : message
                    ),
                  }
                : old
            )
            setOlderMessages((current) =>
              current.map((message) =>
                message.id === parentId
                  ? {
                      ...message,
                      _count: {
                        ...message._count,
                        replies: (message._count?.replies ?? 0) + 1,
                      },
                    }
                  : message
              )
            )
            void utils.channel.get.invalidate({ id: channelid })
            void utils.channel.thread.invalidate()
          }
          setLiveMessages((current) => [
            ...current.filter((message) => message.id !== event.message.id),
            event.message as MessageView,
          ])
        }
      },
    }
  )
  const sendMessageMutation = trpc.channel.sendMessage.useMutation()
  const submit = () => {
    const workspaceId = workspace.data?.id
    if (!workspaceId) return
    const text = encodeMentions(trimBlankLines(inputContent), pendingMentions)
    if (!text && !attachedImageUrl) return
    stickToBottom.current = true
    if (editingMessage) {
      editMessageMutation.mutate({
        channelId: channelid,
        messageId: editingMessage.id,
        content: { blocks: [{ type: "text", content: text }] },
      }, { onSuccess: () => { setInputContent(""); setEditingMessage(null) } })
      return
    }
    sendMessageMutation
      .mutateAsync({
        workspaceId,
        channelId: channelid,
        inReplyToId: replyingTo?.id,
        content: {
          blocks: [
            ...(text ? [{ type: "text", content: text }] : []),
            ...(attachedImageUrl
              ? [{ type: "image", content: { src: attachedImageUrl } }]
              : []),
          ],
        },
      })
      .then(() => {
        setInputContent("")
        setAttachedImageUrl("")
        setReplyingTo(null)
        setPendingMentions([])
        setMentionQuery(null)
        capture("message.send", {
          channelId: channelid,
          workspaceId: workspace.data?.id,
        })
      })
  }
  const editMessageMutation = trpc.channel.editMessage.useMutation()
  const startEditing = (message: MessageView) => {
    const text = message.content?.blocks?.map((block) => typeof block.content === "string" ? block.content : "").join("\n") ?? ""
    setEditingMessage(message)
    setReplyingTo(null)
    setInputContent(text)
    inputRef.current?.focus()
  }
  const submitThreadReply = () => {
    const workspaceId = workspace.data?.id
    const text = trimBlankLines(threadInput)
    if (!workspaceId || !replyMessageId || !isMember || !text) return
    sendMessageMutation
      .mutateAsync({
        workspaceId,
        channelId: channelid,
        inReplyToId: replyMessageId,
        content: { blocks: [{ type: "text", content: text }] },
      })
      .then(() => setThreadInput(""))
  }
  const deleteMessagesMutation = trpc.channel.deleteMessage.useMutation({
    onSuccess: (_, variables) => {
      removeMessages(variables.messageIds)
      clearSelection()
      setPendingDelete([])
    },
  })
  const thread = trpc.channel.thread.useQuery(
    { channelId: channelid, messageId: replyMessageId! },
    { enabled: repliesOpen && !!replyMessageId, staleTime: 30000 }
  )
  const threadRootMessage =
    messages.find((message) => message.id === replyMessageId) ??
    (thread.data?.root as MessageView | null | undefined) ??
    undefined
  const threadReplyMessages = sortMessages([
    ...((thread.data?.replies ?? []) as MessageView[]),
    ...messages.filter((message) => message.inReplyToId === replyMessageId),
  ])
  const threadScrollRef = useRef<HTMLDivElement>(null)
  const threadContentRef = useRef<HTMLDivElement>(null)
  const threadStickToBottom = useRef(true)
  useLayoutEffect(() => {
    threadStickToBottom.current = true
    const scroller = threadScrollRef.current
    const content = threadContentRef.current
    if (!scroller || !content) return
    const toBottom = () => {
      if (threadStickToBottom.current) {
        scroller.scrollTop = scroller.scrollHeight
      }
    }
    toBottom()
    const observer = new ResizeObserver(toBottom)
    observer.observe(content)
    return () => observer.disconnect()
  }, [repliesOpen, repliesPanelSlot, replyMessageId])
  const [attachImageOpen, setAttachImageOpen] = useState(false)
  const [attachImageUrl, setAttachImageUrl] = useState("")
  const [attachedImageUrl, setAttachedImageUrl] = useState("")
  return (
    <div className="flex h-full w-full flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          onScroll={(ev) => {
            const el = ev.currentTarget
            stickToBottom.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 80
            if (el.scrollTop < 300) void loadOlder()
          }}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto py-4"
        >
          <div className="flex flex-1 flex-col px-6 pb-4">
            <div className="flex-1" />
            {hasMoreOlder ? (
              <div className="text-sm text-muted-foreground">
                {loadingOlder ? "Loading older messages..." : ""}
              </div>
            ) : (
              <>
                <div className="mb-1 text-xl">{channelTitle}</div>
                <div className="mb-4">
                  This is the start of this{" "}
                  {channel.data?.visibility !== "DIRECT" &&
                  channel.data?.visibility !== "APP"
                    ? "channel"
                    : "conversation"}
                </div>
                <Separator />
              </>
            )}
          </div>
          {messages?.map((item, index) => {
            if (!channel.data) return null
            if (
              channel.data?.replyType == "THREAD" &&
              item.inReplyToId !== null
            )
              return null
            return (
              <MessageItem
                channel={channel.data}
                isMobile={isMobile}
                key={item.id}
                message={item}
                workspaceslug={workspaceslug}
                memberMembershipIds={memberMembershipIds}
                compact={shouldCompact(messages[index - 1], item)}
                selected={selectedIds.has(item.id)}
                selectedCount={selectedIds.size}
                viewerId={membership.data?.id}
                memberNames={memberNames}
                onSelect={(ev) => selectMessage(item.id, ev)}
                onToggleSelect={() => toggleMessage(item.id)}
                onClearSelection={clearSelection}
                onDelete={
                  canDeleteFor(item.id)
                    ? () => setPendingDelete(deleteTargets(item.id))
                    : undefined
                }
                saved={membership.data?.messageSaves.some((save) => save.messageId === item.id)}
                onSave={isMember ? () => toggleSavedMessage(item.id) : undefined}
                pinned={item.pinned}
                onPin={canPinMessages ? () => toggleMessagePin(item) : undefined}
                onReply={
                  isMember
                    ? channel.data.replyType == "DIRECT"
                      ? () => {
                          stickToBottom.current = true
                          setReplyingTo(item)
                          inputRef.current?.focus()
                        }
                      : () => {
                          setReplyMessageId(item.id)
                          setRepliesOpen(true)
                        }
                    : undefined
                }
                onViewReplies={() => {
                  setReplyMessageId(item.id)
                  setRepliesOpen(true)
                }}
                onEdit={isMember && item.sentById === membership.data?.id ? () => startEditing(item) : undefined}
                quickReactions={quickReactions}
                onReact={
                  isMember ? (emoji) => react(item.id, emoji) : undefined
                }
              />
            )
          })}
          <div
            className={`relative w-full px-6 pt-0 ${!ready || isMember ? "" : "border-t"}`}
          >
            {seenBy.length > 0 && (
              <div className="pointer-events-none absolute right-6 bottom-full flex flex-row items-center gap-1 text-xs leading-4 text-muted-foreground">
                <Eye size={12} />{" "}
                {seenBy.length > 3
                  ? `${seenBy.slice(0, 3).join(", ")} +${seenBy.length - 3}`
                  : seenBy.join(", ")}
              </div>
            )}
          </div>
        </div>
        <div
          className={`relative w-full p-6 pt-0 ${!ready || isMember ? "" : "border-t"}`}
        >
          {mentionOptions.length > 0 && (
            <div
              onMouseDown={(ev) => ev.preventDefault()}
              className="absolute bottom-full left-6 z-20 mb-1 w-64 overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
            >
              {mentionOptions.map((option, index) => (
                <div
                  key={option.userId}
                  onClick={() => pickMention(option)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-sm",
                    index === mentionIndex && "bg-accent text-accent-foreground"
                  )}
                >
                  <User size={16} className="shrink-0" />
                  <span className="truncate">{option.membership.name}</span>
                </div>
              ))}
            </div>
          )}
          {isMember && typingText && (
            <div className="pointer-events-none absolute bottom-1 left-6 flex animate-in items-center gap-1.5 text-xs text-muted-foreground duration-200 fade-in slide-in-from-bottom-1">
              <span className="flex items-center gap-0.5">
                <span className="size-1 animate-typing-dot rounded-full bg-current" />
                <span className="size-1 animate-typing-dot rounded-full bg-current [animation-delay:150ms]" />
                <span className="size-1 animate-typing-dot rounded-full bg-current [animation-delay:300ms]" />
              </span>
              {typingText}
            </div>
          )}
          {!ready ? null : isMember ? (
            <InputGroup>
              {replyingTo && (
                <InputGroupAddon align={"block-start"} className="border-b">
                  <CornerUpLeft className="size-3.5" />
                  <span className="text-xs">
                    Replying to{" "}
                    <span className="font-medium">
                      {replyingTo.sentBy?.name}
                    </span>
                  </span>
                  <div className="flex-1" />
                  <Button
                    size={"icon-sm"}
                    variant={"ghost"}
                    title="Cancel reply"
                    onClick={() => setReplyingTo(null)}
                  >
                    <X />
                  </Button>
                </InputGroupAddon>
              )}
              <InputGroupAddon
                align={"block-start"}
                className="flex flex-row flex-wrap items-center gap-0.5 border-b py-2 pb-2"
              >
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        size={"icon-sm"}
                        variant={"ghost"}
                        title="Heading"
                      >
                        <Heading />
                      </Button>
                    }
                  />
                  <PopoverContent className="flex w-fit flex-row gap-0.5 p-1">
                    <Button
                      key={1}
                      size={"icon-sm"}
                      variant={"ghost"}
                      title="Heading 1"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => setHeading(1)}
                    >
                      H1
                    </Button>
                    <Button
                      key={2}
                      size={"icon-sm"}
                      variant={"ghost"}
                      title="Heading 2"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => setHeading(2)}
                    >
                      H2
                    </Button>
                    <Button
                      key={3}
                      size={"icon-sm"}
                      variant={"ghost"}
                      title="Heading 3"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => setHeading(3)}
                    >
                      H3
                    </Button>
                    <Button
                      key={4}
                      size={"icon-sm"}
                      variant={"ghost"}
                      title="Heading 4"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => setHeading(4)}
                    >
                      H4
                    </Button>
                    <Button
                      key={5}
                      size={"icon-sm"}
                      variant={"ghost"}
                      title="Heading 5"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => setHeading(5)}
                    >
                      H5
                    </Button>
                    <Button
                      key={6}
                      size={"icon-sm"}
                      variant={"ghost"}
                      title="Heading 6"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => setHeading(6)}
                    >
                      H6
                    </Button>
                  </PopoverContent>
                </Popover>
                <FormatButton
                  label="Bold (Ctrl+B)"
                  onPress={() => wrapSelection("**")}
                >
                  <Bold />
                </FormatButton>
                <FormatButton
                  label="Italic (Ctrl+I)"
                  onPress={() => wrapSelection("_")}
                >
                  <Italic />
                </FormatButton>
                <FormatButton
                  label="Strikethrough"
                  onPress={() => wrapSelection("~~")}
                >
                  <Strikethrough />
                </FormatButton>
                <FormatButton
                  label="Inline code (Ctrl+E)"
                  onPress={() => wrapSelection("`")}
                >
                  <Code />
                </FormatButton>
                <Separator orientation="vertical" className="mx-1 h-7" />
                <FormatButton label="Link" onPress={linkSelection}>
                  <LinkIcon />
                </FormatButton>
                <FormatButton label="Quote" onPress={() => prefixLines("> ")}>
                  <Quote />
                </FormatButton>
                <FormatButton
                  label="Code block"
                  onPress={() => wrapSelection("```\n", "\n```")}
                >
                  <SquareCode />
                </FormatButton>
                <FormatButton
                  label="Divider"
                  onPress={() => insertBlock("---")}
                >
                  <Minus />
                </FormatButton>
                <FormatButton
                  label="Table"
                  onPress={() =>
                    insertBlock(
                      "| Column 1 | Column 2|\n| --- | --- |\n| Cell | Cell |",
                      "Column 1"
                    )
                  }
                >
                  <Table />
                </FormatButton>
                <Separator orientation="vertical" className="mx-1 h-7" />
                <FormatButton
                  label="Bulleted list"
                  onPress={() => prefixLines("- ")}
                >
                  <List />
                </FormatButton>
                <FormatButton
                  label="Numbered list"
                  onPress={() => prefixLines("1. ")}
                >
                  <ListOrdered />
                </FormatButton>
                <FormatButton
                  label="Tasklist"
                  onPress={() => prefixLines("- [ ] ")}
                >
                  <ListChecks />
                </FormatButton>
              </InputGroupAddon>
              <InputGroupTextarea
                ref={inputRef}
                value={inputContent}
                onChange={(ev) => {
                  const value = ev.target.value
                  const upToCaret = value.slice(0, ev.target.selectionStart)
                  const match = /(^|\s)@([^\s@]*)$/.exec(upToCaret)
                  setInputContent(value)
                  notifyTyping(value)
                  setMentionQuery(
                    match
                      ? {
                          start: upToCaret.length - match[2]!.length - 1,
                          text: match[2]!,
                        }
                      : null
                  )
                  setMentionIndex(0)
                }}
                onBlur={() => setMentionQuery(null)}
                onKeyDown={(ev) => {
                  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey) {
                    const markers: Record<string, string> = {
                      b: "**",
                      i: "_",
                      e: "`",
                    }
                    const marker = markers[ev.key.toLowerCase()]
                    if (marker) {
                      ev.preventDefault()
                      wrapSelection(marker)
                      return
                    }
                  }
                  if (mentionOptions.length > 0) {
                    if (ev.key == "ArrowDown" || ev.key == "ArrowUp") {
                      ev.preventDefault()
                      setMentionIndex(
                        (index) =>
                          (index +
                            (ev.key == "ArrowDown" ? 1 : -1) +
                            mentionOptions.length) %
                          mentionOptions.length
                      )
                      return
                    }
                    if (ev.key == "Enter" || ev.key == "Tab") {
                      ev.preventDefault()
                      pickMention(
                        mentionOptions[mentionIndex] ?? mentionOptions[0]!
                      )
                      return
                    }
                    if (ev.key == "Escape") {
                      setMentionQuery(null)
                      return
                    }
                  }
                  if (ev.key == "Escape") {
                    setReplyingTo(null)
                    if (editingMessage) { setEditingMessage(null); setInputContent("") }
                  }
                  if (!ev.shiftKey && ev.key == "Enter") {
                    ev.preventDefault()
                    submit()
                  }
                }}
                rows={1}
                placeholder={editingMessage ? "Edit message" : `Message ${channelTitle}`}
                maxLength={LIMITS.messageText}
              />
              <InputGroupAddon className="flex flex-row" align={"block-end"}>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button size="icon-sm" variant={"default"}>
                    <PlusIcon />
                  </Button>} />
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => setAttachImageOpen(true)}>
                      <LinkIcon /> Image URL
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Dialog open={attachImageOpen} onOpenChange={setAttachImageOpen}>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Attach Image</DialogTitle>
                      <DialogDescription>Enter an image URL</DialogDescription>
                    </DialogHeader>
                    <Input type="url" placeholder="Image URL" value={attachImageUrl} onChange={(ev) => setAttachImageUrl(ev.target.value)} />
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setAttachImageOpen(false)}>
                        <XIcon /> Cancel
                      </Button>
                      <Button
                        disabled={!/^https?:\/\//i.test(attachImageUrl.trim())}
                        onClick={() => {
                          setAttachedImageUrl(attachImageUrl.trim())
                          setAttachImageUrl("")
                          setAttachImageOpen(false)
                        }}
                      >
                        <PaperclipIcon /> Attach
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                {attachedImageUrl && (
                  <div className="flex items-center gap-1 rounded-md border px-2 text-xs">
                    <ImageIcon size={14} />
                    <span className="max-w-32 truncate">{attachedImageUrl}</span>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Remove attached image"
                      onClick={() => setAttachedImageUrl("")}
                    >
                      <XIcon />
                    </Button>
                  </div>
                )}
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button size="icon-sm" variant={"ghost"}>
                        <SmileIcon />
                      </Button>
                    }
                  />
                  <PopoverContent className={"w-fit p-0"}>
                    <EmojiPicker
                      className="h-85.5"
                      onEmojiSelect={({ emoji }) => {
                        setInputContent(inputContent + emoji)
                      }}
                    >
                      <EmojiPickerSearch />
                      <EmojiPickerContent />
                      <EmojiPickerFooter />
                    </EmojiPicker>
                  </PopoverContent>
                </Popover>
                <div className="flex-1" />
                <Button size="icon-sm" onClick={submit}>
                  {editingMessage ? <PencilIcon /> : <Send />}
                </Button>
              </InputGroupAddon>
            </InputGroup>
          ) : (
            <JoinChanelRow
              channel={channel}
              workspace={workspace}
              messagesListen={messagesListen}
            />
          )}
        </div>
        <Dialog
          open={pendingDelete.length > 0}
          onOpenChange={(open) => {
            if (!open) setPendingDelete([])
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Delete{" "}
                {pendingDelete.length === 1
                  ? "message"
                  : `${pendingDelete.length} messages`}
                ?
              </DialogTitle>
              <DialogDescription>This can't be undone.</DialogDescription>
            </DialogHeader>
            {deleteMessagesMutation.error && (
              <div className="text-sm text-destructive">
                {deleteMessagesMutation.error.message}
              </div>
            )}
            <DialogFooter>
              <Button variant={"ghost"} onClick={() => setPendingDelete([])}>
                Cancel
              </Button>
              <Button
                variant={"destructive"}
                disabled={deleteMessagesMutation.isPending}
                onClick={() =>
                  deleteMessagesMutation.mutate({
                    channelId: channelid,
                    messageIds: pendingDelete.map((item) => item.id),
                  })
                }
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {repliesOpen &&
        repliesPanelSlot &&
        createPortal(
          <aside className="flex h-full w-[min(40rem,50vw)] shrink-0 flex-col border-l bg-background">
            <div className="flex h-12.5 items-center gap-2 border-b px-2">
              {/* <ReplyIcon className="size-4" />
              <div className="font-semibold">Replies</div> */}
              <Button variant="ghost">
                <ReplyIcon />
                Replies
              </Button>
              <div className="flex-1" />
              <Button
                size="icon"
                variant="ghost"
                title="Close replies"
                onClick={() => setRepliesOpen(false)}
              >
                <X />
              </Button>
            </div>
            <div className="shrink-0 py-3">
              {threadRootMessage && (
                <MessageItem
                  channel={channel.data!}
                  isMobile={isMobile}
                  key={threadRootMessage.id}
                  message={threadRootMessage}
                  workspaceslug={workspaceslug}
                  memberMembershipIds={memberMembershipIds}
                  selected={selectedIds.has(threadRootMessage.id)}
                  selectedCount={selectedIds.size}
                  viewerId={membership.data?.id}
                  memberNames={memberNames}
                  onSelect={(event) =>
                    selectMessage(threadRootMessage.id, event)
                  }
                  onToggleSelect={() => toggleMessage(threadRootMessage.id)}
                  onClearSelection={clearSelection}
                  onDelete={
                    canDeleteFor(threadRootMessage.id)
                      ? () =>
                          setPendingDelete(deleteTargets(threadRootMessage.id))
                      : undefined
                  }
                  saved={membership.data?.messageSaves.some((save) => save.messageId === threadRootMessage.id)}
                  onSave={isMember ? () => toggleSavedMessage(threadRootMessage.id) : undefined}
                  pinned={threadRootMessage.pinned}
                  onPin={canPinMessages ? () => toggleMessagePin(threadRootMessage) : undefined}
                  hideViewReplies
                  isInReplyPanel
                  quickReactions={quickReactions}
                  onReact={
                    isMember
                      ? (emoji) => react(threadRootMessage.id, emoji)
                      : undefined
                  }
                />
              )}
            </div>
            <Separator />
            <div
              ref={threadScrollRef}
              onScroll={(ev) => {
                const el = ev.currentTarget
                threadStickToBottom.current =
                  el.scrollHeight - el.scrollTop - el.clientHeight < 80
              }}
              className="min-h-0 flex-1 overflow-y-auto py-3"
            >
              <div ref={threadContentRef}>
                {thread.isLoading && (
                  <div className="px-4 text-sm text-muted-foreground">
                    Loading replies...
                  </div>
                )}
                {threadReplyMessages.map((message, index) => (
                  <MessageItem
                    channel={channel.data!}
                    isMobile={isMobile}
                    key={message.id}
                    message={message}
                    workspaceslug={workspaceslug}
                    memberMembershipIds={memberMembershipIds}
                    compact={shouldCompact(
                      threadReplyMessages[index - 1],
                      message
                    )}
                    selected={selectedIds.has(message.id)}
                    selectedCount={selectedIds.size}
                    viewerId={membership.data?.id}
                    memberNames={memberNames}
                    onSelect={(event) => selectMessage(message.id, event)}
                    onToggleSelect={() => toggleMessage(message.id)}
                    onClearSelection={clearSelection}
                    onDelete={
                      canDeleteFor(message.id)
                        ? () => setPendingDelete(deleteTargets(message.id))
                        : undefined
                    }
                    saved={membership.data?.messageSaves.some((save) => save.messageId === message.id)}
                    onSave={isMember ? () => toggleSavedMessage(message.id) : undefined}
                    pinned={message.pinned}
                    onPin={canPinMessages ? () => toggleMessagePin(message) : undefined}
                    hideViewReplies
                    isInReplyPanel
                    quickReactions={quickReactions}
                    onReact={
                      isMember ? (emoji) => react(message.id, emoji) : undefined
                    }
                  />
                ))}
              </div>
            </div>
            {isMember && (
              <div className="border-t p-4">
                <InputGroup>
                  <InputGroupTextarea
                    value={threadInput}
                    onChange={(event) => setThreadInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (!event.shiftKey && event.key === "Enter") {
                        event.preventDefault()
                        submitThreadReply()
                      }
                    }}
                    placeholder="Reply to thread"
                    maxLength={LIMITS.messageText}
                    rows={1}
                  />
                  <InputGroupAddon className="flex flex-row" align="block-end">
                    <Popover>
                      <PopoverTrigger
                        render={
                          <Button size="icon-sm" variant="ghost">
                            <SmileIcon />
                          </Button>
                        }
                      />
                      <PopoverContent className="w-fit p-0">
                        <EmojiPicker
                          className="h-85.5"
                          onEmojiSelect={({ emoji }) =>
                            setThreadInput((current) => current + emoji)
                          }
                        >
                          <EmojiPickerSearch />
                          <EmojiPickerContent />
                          <EmojiPickerFooter />
                        </EmojiPicker>
                      </PopoverContent>
                    </Popover>
                    <div className="flex-1" />
                    <Button
                      size="icon-sm"
                      onClick={submitThreadReply}
                      disabled={sendMessageMutation.isPending}
                    >
                      <Send />
                    </Button>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            )}
          </aside>,
          repliesPanelSlot
        )}
    </div>
  )
}

type MessageView = {
  id: string
  createdAt: Date | string
  sentById: string
  pinned?: boolean
  sentBy?: {
    name?: string | null
    profilePicture?: string | null
    appId?: string | null
    statusMessage?: string | null
  }
  content: {
    blocks?: {
      type: string
      content?:
        | string
        | {
            buttons?: {
              label: string
              type?: string
              id?: string
              action?: { type?: string; includeValues?: string[] }
            }[]
            options?: {
              label: string
              value: string
            }[]
            onChange?: {
              type?: string
            }
            id?: string
            actionId?: string
            placeholder?: string
          }
    }[]
    mentions?: string[]
  } | null
  inReplyToId?: string | null
  inReplyTo?: {
    id: string
    content: MessageView["content"]
    sentBy?: {
      name?: string | null
    }
  } | null
  reactions?: Record<string, string[]> | null
  _count?: { replies: number }
}

const trimBlankLines = (text: string) =>
  text.replace(/^(?:[ \t]*\r?\n)+/, "").replace(/(?:\r?\n[ \t]*)+$/, "")

function sortMessages(messages: MessageView[]) {
  return [
    ...new Map(messages.map((message) => [message.id, message])).values(),
  ].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
      a.id.localeCompare(b.id)
  )
}

function JoinChanelRow({
  channel,
  workspace,
  messagesListen,
}: {
  channel: { data: any; refetch: () => Promise<unknown> }
  workspace: { data: any; refetch: () => Promise<unknown> }
  messagesListen: { reset: () => void }
}) {
  const joinChannelMutation = trpc.channel.joinPublicChannel.useMutation({
    onSuccess: () => {
      channel.refetch()
      workspace.refetch()
      messagesListen.reset()
    },
  })
  return (
    <div className="flex w-full flex-row items-center pt-6">
      <div className="text-lg">#{channel?.data?.name}</div>
      <div className="flex-1" />
      <Button
        onClick={() => {
          joinChannelMutation.mutate({
            channelId: channel?.data?.id,
            workspaceId: workspace.data?.id,
          })
        }}
      >
        <PlusIcon />
        Join
      </Button>
    </div>
  )
}

function MessageItem({
  channel,
  isMobile,
  compact = false,
  message,
  workspaceslug,
  memberMembershipIds,
  selected = false,
  selectedCount = 0,
  viewerId,
  memberNames,
  onSelect,
  onToggleSelect,
  onClearSelection,
  onDelete,
  saved = false,
  onSave,
  pinned = false,
  onPin,
  onEdit,
  onReply,
  onViewReplies,
  hideViewReplies = false,
  quickReactions,
  onReact,
  isInReplyPanel = false,
}: {
  channel: Channel
  isMobile: boolean
  compact?: boolean
  message: MessageView
  workspaceslug: string
  memberMembershipIds: Map<string, string>
  selected?: boolean
  selectedCount?: number
  viewerId?: string
  memberNames: Map<string, string>
  onSelect?: (ev: React.MouseEvent) => void
  onToggleSelect?: () => void
  onClearSelection?: () => void
  onDelete?: () => void
  saved?: boolean
  onSave?: () => void
  pinned?: boolean
  onPin?: () => void
  onEdit?: () => void
  onReply?: () => void
  onViewReplies?: () => void
  hideViewReplies?: boolean
  quickReactions: string[]
  onReact?: (emoji: string) => void
  isInReplyPanel?: boolean
}) {
  const reactionEntries = Object.entries(message.reactions ?? {}).filter(
    ([, users]) => users.length > 0
  )
  const replyCount = message._count?.replies ?? 0
  const mentioned =
    !!viewerId && !!message.content?.mentions?.includes(viewerId)
  return (
    <div
      id={`message-${message.id}`}
      data-selected={selected}
      onClick={onSelect}
      onMouseDown={(ev) => {
        if (ev.shiftKey) ev.preventDefault()
      }}
      className={cn(
        "group relative flex w-full cursor-default flex-row gap-3 px-6 pt-1 pb-1",
        selected
          ? "bg-primary/10"
          : mentioned
            ? "bg-primary/15 hover:bg-primary/20"
            : "hover:bg-black/5",
        mentioned && "shadow-[inset_3px_0_0_var(--primary)]"
      )}
    >
      <MessageToolbar
        selected={selected}
        selectedCount={selectedCount}
        quickReactions={quickReactions}
        onReact={onReact}
        onToggle={onToggleSelect}
        onClear={onClearSelection}
        onDelete={onDelete}
        saved={saved}
        onSave={onSave}
        pinned={pinned}
        onPin={onPin}
        onEdit={onEdit}
        onReply={onReply}
      />
      {compact ? (
        <div className="mt-0.5 w-10 shrink-0 text-center text-[10px] leading-5 whitespace-nowrap text-muted-foreground opacity-0 group-hover:opacity-100">
          <MessageTime date={message.createdAt} clock />
        </div>
      ) : (
        <div className="mt-0.5 flex h-10 w-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-md border bg-muted">
          {message.sentBy?.profilePicture ? (
            <img src={message.sentBy.profilePicture} />
          ) : message.sentBy?.appId == null ? (
            <User size={20} />
          ) : (
            <BotIcon size={20} />
          )}
        </div>
      )}
      <div className={`flex flex-col ${isMobile ? "min-w-0 flex-1" : ""}`}>
        {message.inReplyToId != null && !isInReplyPanel && (
          <ReplyPreview reply={message.inReplyTo} memberNames={memberNames} />
        )}
        {!compact && (
          <div className="flex flex-row items-center gap-2">
            {memberMembershipIds.has(message.sentById) ? (
              message.sentBy?.statusMessage?.trim() ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Link
                        href={`/client/${workspaceslug}/directory/user/${memberMembershipIds.get(message.sentById)}`}
                        onClick={(event) => event.stopPropagation()}
                        className="text-sm font-semibold hover:underline"
                      >
                        {message.sentBy?.name}
                      </Link>
                    }
                  />
                  <TooltipContent>
                    {message.sentBy.statusMessage}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Link
                  href={`/client/${workspaceslug}/directory/user/${memberMembershipIds.get(message.sentById)}`}
                  onClick={(event) => event.stopPropagation()}
                  className="text-sm font-semibold hover:underline"
                >
                  {message.sentBy?.name}
                </Link>
              )
            ) : (
              <div className="text-sm font-semibold">
                {message.sentBy?.name}
              </div>
            )}
            {message.sentBy?.appId != null && <BotIcon size={14} />}
            <MessageTime
              date={message.createdAt}
              className="text-xs text-muted-foreground"
            />
          </div>
        )}
        <div
          className={`flex flex-col gap-2 ${isMobile ? "w-full min-w-0" : "min-w-100"}`}
        >
          {message.content?.blocks && (
            <MessageBlocks
              blocks={message.content.blocks}
              messageId={message.id}
              channelId={channel.id}
              mentions={message.content.mentions}
              viewerId={viewerId}
              memberNames={memberNames}
            />
          )}
        </div>
        {(reactionEntries.length > 0 ||
          (!hideViewReplies &&
            channel.replyType == "THREAD" &&
            replyCount !== 0)) && (
          <div
            className="mt-1 flex flex-row flex-wrap gap-1"
            onClick={(ev) => ev.stopPropagation()}
          >
            {!hideViewReplies &&
              channel.replyType == "THREAD" &&
              replyCount !== 0 && (
                <Button size="sm" variant={"ghost"} onClick={onViewReplies}>
                  <ReplyIcon /> {replyCount} Repl{replyCount == 1 ? "y" : "ies"}
                </Button>
              )}
            {reactionEntries.map(([key, users]) => {
              const emoji = decodeEmoji(key)
              const mine = !!viewerId && users.includes(viewerId)
              return (
                <button
                  key={emoji}
                  type="button"
                  disabled={!onReact}
                  onClick={() => onReact?.(emoji)}
                  title={users
                    .map((id) => memberNames.get(id) ?? "unknown")
                    .join(", ")}
                  className={cn(
                    "flex cursor-pointer flex-row items-center gap-1 rounded-full border px-2 py-0.5 text-xs",
                    mine
                      ? "border-primary bg-primary/10 text-primary"
                      : "bg-muted/50 hover:bg-muted"
                  )}
                >
                  <span>{emoji}</span>
                  <span>{users.length}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function shouldCompact(prev: MessageView | undefined, message: MessageView) {
  if (message.inReplyToId) return false
  if (!prev || prev.sentById !== message.sentById) return false
  return (
    new Date(message.createdAt).getTime() - new Date(prev.createdAt).getTime() <
    3600000
  )
}

function MessageTime({
  date,
  clock = false,
  className,
}: {
  date: Date | string
  clock?: boolean
  className?: string
}) {
  const now = useNow()
  const value = new Date(date)
  return (
    <time
      dateTime={value.toISOString()}
      title={value.toLocaleString([], {
        dateStyle: "full",
        timeStyle: "medium",
      })}
      className={className}
    >
      {clock ? formatClock(value) : formatMessageTime(value, now)}
    </time>
  )
}

function MessageToolbar({
  selected,
  selectedCount,
  quickReactions,
  onReact,
  onToggle,
  onClear,
  onDelete,
  saved,
  onSave,
  pinned,
  onPin,
  onEdit,
  onReply,
}: {
  selected: boolean
  selectedCount: number
  quickReactions: string[]
  onReact?: (emoji: string) => void
  onToggle?: () => void
  onClear?: () => void
  onDelete?: () => void
  saved?: boolean
  onSave?: () => void
  pinned?: boolean
  onPin?: () => void
  onReply?: () => void
  onEdit?: () => void
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  return (
    <div
      onClick={(ev) => ev.stopPropagation()}
      onMouseDown={(ev) => ev.stopPropagation()}
      className={cn(
        "pointer-events-none absolute -top-4 right-6 z-10 flex flex-row items-center gap-0.5 rounded-md border bg-background p-0.5 opacity-0 shadow-sm group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100",
        pickerOpen && "pointer-events-auto opacity-100"
      )}
    >
      {onReact && (
        <>
          {quickReactions.map((emoji) => (
            <Button
              key={emoji}
              size={"icon-sm"}
              variant={"ghost"}
              title={`React with ${emoji}`}
              onClick={() => onReact(emoji)}
            >
              <span className="text-base leading-none">{emoji}</span>
            </Button>
          ))}
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger
              render={
                <Button size={"icon-sm"} variant={"ghost"} title="Add reaction">
                  <SmilePlus />
                </Button>
              }
            />
            <PopoverContent className={"w-fit p-0"}>
              <EmojiPicker
                className="h-85.5"
                onEmojiSelect={({ emoji }) => {
                  setPickerOpen(false)
                  onReact(emoji)
                }}
              >
                <EmojiPickerSearch />
                <EmojiPickerContent />
                <EmojiPickerFooter />
              </EmojiPicker>
            </PopoverContent>
          </Popover>
          <Separator orientation="vertical" className="mx-0.5 h-4" />
        </>
      )}
      {onEdit && (
        <Button
          size={"icon-sm"}
          variant={"ghost"}
          title="Edit"
          onClick={onEdit}
        >
          <PencilIcon />
        </Button>
      )}
      {onReply && (
        <Button
          size={"icon-sm"}
          variant={"ghost"}
          title="Reply"
          onClick={onReply}
        >
          <CornerUpLeft />
        </Button>
      )}
      {onDelete && (
        <Button
          size={"icon-sm"}
          variant={"ghost"}
          title={
            selected && selectedCount > 1
              ? `Delete ${selectedCount} messages`
              : `Delete message`
          }
          className={"text-destructive"}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      )}
      {onSave && (
        <Button
          size={"icon-sm"}
          variant={"ghost"}
          title={saved ? "Remove saved message" : "Save Message"}
          onClick={onSave}
        >
          {saved ? <BookmarkOffIcon /> : <BookmarkIcon />}
        </Button>
      )}
      {onPin && (
        <Button
          size="icon-sm"
          variant="ghost"
          title={pinned ? "Unpin message" : "Pin message"}
          onClick={onPin}
        >
          {pinned ? <PinOff /> : <Pin />}
        </Button>
      )}
      <Button
        size={"icon-sm"}
        variant={"ghost"}
        title={selected ? "Deselect" : "Select"}
        onClick={onToggle}
      >
        <SquareDashed className={selected ? "text-primary" : undefined} />
      </Button>
      {selectedCount > 0 && (
        <Button
          size={"icon-sm"}
          variant={"ghost"}
          title="Clear selection"
          onClick={onClear}
        >
          <SquareDashedX />
        </Button>
      )}
    </div>
  )
}

function ReplyPreview({
  reply,
  memberNames,
}: {
  reply?: MessageView["inReplyTo"]
  memberNames: Map<string, string>
}) {
  const first = reply?.content?.blocks?.find(
    (block) => block.type === "text"
  )?.content
  const text = plainMentions(
    typeof first === "string" ? first : "",
    memberNames
  )
  return (
    <div
      onClick={(ev) => {
        if (!reply) return
        ev.stopPropagation()
        document
          .getElementById(`message-${reply.id}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      }}
      className={cn(
        "mb-0.5 flex flex-row items-center gap-1.5 text-xs text-muted-foreground",
        reply && "cursor-pointer hover:text-foreground"
      )}
    >
      <CornerUpLeft className="size-3 shrink-0" />
      {reply ? (
        <>
          <span className="font-medium">{reply.sentBy?.name}</span>
          <span className="max-w-96 truncate">{text}</span>
        </>
      ) : (
        <span className="italic">Original message was deleted</span>
      )}
    </div>
  )
}

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const plainMentions = (text: string, names: Map<string, string>) =>
  text.replace(
    /<@([0-9a-fA-F-]{36})>/g,
    (_, id: string) => `@${names.get(id) ?? "unknown"}`
  )

const encodeMentions = (
  text: string,
  mentions: { id: string; name: string }[]
) => {
  if (!mentions.length) return text
  const ids = new Map<string, string[]>()
  mentions.forEach((m) => ids.set(m.name, [...(ids.get(m.name) ?? []), m.id]))
  const names = [...ids.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
  return text.replace(
    new RegExp(`@(${names.join("|")})`, "g"),
    (_, name: string) => {
      const queue = ids.get(name)!
      return `<@${queue.length > 1 ? queue.shift() : queue[0]}>`
    }
  )
}

function FormatButton({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      size={"icon-sm"}
      variant={"ghost"}
      title={label}
      aria-label={label}
      onMouseDown={(ev) => ev.preventDefault()}
      onClick={onPress}
    >
      {children}
    </Button>
  )
}
