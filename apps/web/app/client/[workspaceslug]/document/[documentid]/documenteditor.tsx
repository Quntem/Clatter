"use client"

import { Plate, usePlateEditor } from "platejs/react"
import type { Value } from "platejs"
import { useEffect, useState } from "react"
import { trpc } from "@/lib/trpc"
import { Editor, EditorContainer } from "@workspace/ui/components/editor"
import { BasicBlocksKit } from "@workspace/ui/components/editor/plugins/basic-blocks-kit"
import { SlashKit } from "@workspace/ui/components/editor/plugins/slash-kit"
import { BasicFloatingToolbarKit } from "@workspace/ui/components/editor/plugins/basic-floating-toolbar"
import { BasicMarksKit } from "@workspace/ui/components/editor/plugins/basic-marks-kit"

export function DocumentEditor({
  documentId,
  workspaceId,
}: {
  documentId: string
  workspaceId: string
}) {
  const document = trpc.document.get.useQuery({ workspaceId, documentId })
  const updateDocument = trpc.document.update.useMutation()
  const [content, setContent] = useState<Value | null>(null)

  useEffect(() => {
    if (document.data) {
      const savedContent = document.data.content
      setContent(
        Array.isArray(savedContent) && savedContent.length > 0
          ? (savedContent as unknown as Value)
          : [{ type: "p", children: [{ text: "" }] }]
      )
    }
  }, [document.data])

  if (document.isLoading)
    return (
      <p className="p-4 text-sm text-muted-foreground">Loading document…</p>
    )
  if (document.error)
    return (
      <p className="p-4 text-sm text-destructive">
        Could not load document: {document.error.message}
      </p>
    )
  if (!document.data || !content)
    return <p className="p-4 text-sm text-destructive">Document not found.</p>

  return (
    <LoadedDocumentEditor
      key={documentId}
      content={content}
      onChange={(nextContent) => {
        updateDocument.mutate({ workspaceId, documentId, content: nextContent })
      }}
    />
  )
}

function LoadedDocumentEditor({
  content,
  onChange,
}: {
  content: Value
  onChange: (content: Value) => void
}) {
  const editor = usePlateEditor({
    value: content,
    plugins: [
      ...SlashKit,
      ...BasicBlocksKit,
      ...BasicMarksKit,
      ...BasicFloatingToolbarKit,
    ],
  })

  return (
    <Plate editor={editor} onChange={({ value }) => onChange(value)}>
      <EditorContainer>
        <Editor placeholder="Start Typing" />
      </EditorContainer>
    </Plate>
  )
}
