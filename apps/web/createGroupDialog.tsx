"use client"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { trpc } from "./lib/trpc"

export function CreateGroupDialog({
  open,
  setOpen,
  workspace,
}: {
  open: boolean
  setOpen: (open: boolean) => void
  workspace: { data: any; refetch: () => Promise<unknown> }
}) {
  const [groupName, setGroupName] = useState("")
  const createGroup = trpc.workspace.createGroup.useMutation({
    onSuccess: async () => {
      await workspace.refetch()
      setGroupName("")
      setOpen(false)
    },
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Group</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldTitle>Group Name</FieldTitle>
          <Input
            autoFocus
            placeholder="Group Name"
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            maxLength={80}
            onKeyDown={(event) => {
              if (event.key === "Enter" && groupName.trim() && workspace.data) {
                createGroup.mutate({
                  name: groupName.trim(),
                  workspaceId: workspace.data.id,
                })
              }
            }}
          />
        </Field>
        <DialogFooter>
          <Button
            disabled={!groupName.trim() || !workspace.data || createGroup.isPending}
            onClick={() => {
              if (workspace.data)
                createGroup.mutate({
                  name: groupName.trim(),
                  workspaceId: workspace.data.id,
                })
            }}
          >
            <PlusIcon />
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
