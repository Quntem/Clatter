"use client"

import * as React from "react"

import type { PlateEditor, PlateElementProps } from "platejs/react"

import {
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  PilcrowIcon,
  Quote,
} from "lucide-react"
import { type TComboboxInputElement, KEYS } from "platejs"
import { PlateElement } from "platejs/react"

import {
  InlineCombobox,
  InlineComboboxContent,
  InlineComboboxEmpty,
  InlineComboboxGroup,
  InlineComboboxGroupLabel,
  InlineComboboxInput,
  InlineComboboxItem,
} from "@workspace/ui/components/inline-combobox.js"

type Group = {
  group: string
  items: {
    icon: React.ReactNode
    value: string
    onSelect: (editor: PlateEditor, value: string) => void
    className?: string
    focusEditor?: boolean
    keywords?: string[]
    label?: string
  }[]
}

const insertBasicBlock = (editor: PlateEditor, type: string) => {
  if (type === KEYS.blockquote) {
    editor.tf.insertNodes(
      {
        children: [editor.api.create.block({ type: KEYS.p })],
        type: KEYS.blockquote,
      },
      { select: true }
    )
    return
  }

  if (type === KEYS.hr) {
    editor.tf.insertNodes(editor.api.create.block({ type }), { select: true })
    return
  }

  editor.tf.toggleBlock(type)
}

const groups: Group[] = [
  {
    group: "Basic blocks",
    items: [
      {
        icon: <PilcrowIcon />,
        keywords: ["paragraph"],
        label: "Text",
        value: KEYS.p,
      },
      {
        icon: <Heading1Icon />,
        keywords: ["title", "h1"],
        label: "Heading 1",
        value: KEYS.h1,
      },
      {
        icon: <Heading2Icon />,
        keywords: ["subtitle", "h2"],
        label: "Heading 2",
        value: KEYS.h2,
      },
      {
        icon: <Heading3Icon />,
        keywords: ["subtitle", "h3"],
        label: "Heading 3",
        value: KEYS.h3,
      },
      {
        icon: <Heading3Icon />,
        keywords: ["subtitle", "h4"],
        label: "Heading 4",
        value: KEYS.h4,
      },
      {
        icon: <Heading3Icon />,
        keywords: ["subtitle", "h5"],
        label: "Heading 5",
        value: KEYS.h5,
      },
      {
        icon: <Heading3Icon />,
        keywords: ["subtitle", "h6"],
        label: "Heading 6",
        value: KEYS.h6,
      },
      {
        icon: <Quote />,
        keywords: ["citation", "blockquote", "quote", ">"],
        label: "Blockquote",
        value: KEYS.blockquote,
      },
      {
        icon: <PilcrowIcon />,
        keywords: ["horizontal rule", "divider", "hr"],
        label: "Divider",
        value: KEYS.hr,
      },
    ].map((item) => ({
      ...item,
      onSelect: (editor, value) => insertBasicBlock(editor, value),
    })),
  },
]

export function SlashInputElement(
  props: PlateElementProps<TComboboxInputElement>
) {
  const { editor, element } = props

  return (
    <PlateElement {...props} as="span">
      <InlineCombobox element={element} trigger="/">
        <InlineComboboxInput />

        <InlineComboboxContent>
          <InlineComboboxEmpty>No results</InlineComboboxEmpty>

          {groups.map(({ group, items }) => (
            <InlineComboboxGroup key={group}>
              <InlineComboboxGroupLabel>{group}</InlineComboboxGroupLabel>

              {items.map(
                ({ focusEditor, icon, keywords, label, value, onSelect }) => (
                  <InlineComboboxItem
                    key={value}
                    value={value}
                    onClick={() => onSelect(editor, value)}
                    label={label}
                    focusEditor={focusEditor}
                    group={group}
                    keywords={keywords}
                  >
                    <div className="mr-2 text-muted-foreground">{icon}</div>
                    {label ?? value}
                  </InlineComboboxItem>
                )
              )}
            </InlineComboboxGroup>
          ))}
        </InlineComboboxContent>
      </InlineCombobox>

      {props.children}
    </PlateElement>
  )
}
