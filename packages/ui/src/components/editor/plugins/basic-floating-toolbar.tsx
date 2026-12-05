"use client"

import type { ReactNode } from "react"
import {
  BoldIcon,
  ChevronDownIcon,
  ItalicIcon,
  StrikethroughIcon,
  TypeIcon,
  UnderlineIcon,
} from "lucide-react"
import { useFloatingToolbar, useFloatingToolbarState } from "@platejs/floating"
import { KEYS } from "platejs"
import {
  createPlatePlugin,
  useEditorId,
  useEditorRef,
  useEventEditorValue,
  useMarkToolbarButton,
  useMarkToolbarButtonState,
} from "platejs/react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

function MarkToolbarControl({
  icon,
  label,
  mark,
}: {
  icon: ReactNode
  label: string
  mark: string
}) {
  const state = useMarkToolbarButtonState({ nodeType: mark })
  const { props } = useMarkToolbarButton(state)

  return (
    <Button
      type="button"
      variant={props.pressed ? "secondary" : "ghost"}
      size="icon-sm"
      aria-label={label}
      aria-pressed={props.pressed}
      title={label}
      onMouseDown={props.onMouseDown}
      onClick={props.onClick}
    >
      {icon}
    </Button>
  )
}

function BasicFloatingToolbar() {
  const editor = useEditorRef()
  const editorId = useEditorId()
  const focusedEditorId = useEventEditorValue("last")
  const state = useFloatingToolbarState({ editorId, focusedEditorId })
  const toolbar = useFloatingToolbar(state)

  if (toolbar.hidden) return null

  const controls = [
    { label: "Bold", mark: KEYS.bold, icon: <BoldIcon /> },
    { label: "Italic", mark: KEYS.italic, icon: <ItalicIcon /> },
    { label: "Underline", mark: KEYS.underline, icon: <UnderlineIcon /> },
    {
      label: "Strikethrough",
      mark: KEYS.strikethrough,
      icon: <StrikethroughIcon />,
    },
  ]

  return (
    <div
      ref={toolbar.ref}
      style={toolbar.props.style}
      className="ignore-click-outside/toolbar z-50 flex items-center gap-1 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
      role="toolbar"
      aria-label="Text formatting"
      onMouseDown={() => state.setMousedown(true)}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Turn into"
              title="Turn into"
              onMouseDown={(event) => event.preventDefault()}
            >
              <TypeIcon />
              Turn into
              <ChevronDownIcon />
            </Button>
          }
        />
        <DropdownMenuContent className="w-40" side="bottom">
          {[
            { label: "Paragraph", type: KEYS.p },
            { label: "Heading 1", type: KEYS.h1 },
            { label: "Heading 2", type: KEYS.h2 },
            { label: "Heading 3", type: KEYS.h3 },
            { label: "Heading 4", type: KEYS.h4 },
            { label: "Heading 5", type: KEYS.h5 },
            { label: "Heading 6", type: KEYS.h6 },
            { label: "Blockquote", type: KEYS.blockquote },
          ].map(({ label, type }) => (
            <DropdownMenuItem
              key={type}
              onClick={() =>
                editor.tf.toggleBlock(type, {
                  wrap: type === KEYS.blockquote,
                })
              }
            >
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {controls.map(({ icon, label, mark }) => (
        <MarkToolbarControl key={mark} icon={icon} label={label} mark={mark} />
      ))}
    </div>
  )
}

export const BasicFloatingToolbarKit = [
  createPlatePlugin({
    key: "basic-floating-toolbar",
    render: {
      afterEditable: () => <BasicFloatingToolbar />,
    },
  }),
]
