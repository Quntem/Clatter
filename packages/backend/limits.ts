{
  /*
  Programmer's Note: i tried to be as free and open during writing limits, these limits are only in place to avoid abuse of otherwise infinite character limits 
  Modification of these limits could be changed if this becomes a pretty big thing
  P.S. message blocks are unused right now, and is to prevent a future feature from being abused
 */
}
export const LIMITS = {
  messageText: 10000,
  messageBlocks: 100,
  messageJson: 100000,
  channelName: 80,
  workspaceName: 100,
  workspaceSlug: 64,
  displayName: 100,
  email: 254,
  url: 2048,
  reactionEmoji: 96,
  reactionsPerMessage: 50,
}

export function messageWithinLimits(content: any) {
  const blocks = content?.blocks
  if (blocks !== undefined && !Array.isArray(blocks)) return false
  if ((blocks?.length ?? 0) > LIMITS.messageBlocks) return false
  if (JSON.stringify(content ?? null).length > LIMITS.messageJson) return false
  return (blocks ?? []).every(
    (b: any) =>
      typeof b?.content !== "string" || b.content.length <= LIMITS.messageText
  )
}
