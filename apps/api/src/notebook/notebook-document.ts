import { BadRequestException } from '@nestjs/common'

const CONTENT: Readonly<Record<string, readonly string[]>> = Object.freeze({
  doc: ['paragraph', 'heading', 'bulletList', 'orderedList'],
  paragraph: ['text', 'hardBreak'],
  heading: ['text', 'hardBreak'],
  bulletList: ['listItem'],
  orderedList: ['listItem'],
  listItem: ['paragraph', 'heading', 'bulletList', 'orderedList'],
  text: [],
  hardBreak: [],
})
const MARKS = new Set(['bold', 'italic', 'underline'])
const NODE_KEYS = new Set(['type', 'content', 'text', 'attrs', 'marks'])
const MAX_BYTES = 25_000

export interface DocumentNode {
  type: string
  text?: string
  attrs?: { level: 1 | 2 } | { start: number; type?: null }
  marks?: { type: string }[]
  content?: DocumentNode[]
}

export const EMPTY_NOTE: DocumentNode = { type: 'doc', content: [{ type: 'paragraph' }] }

function invalid(): never {
  throw new BadRequestException('Unsupported notebook document')
}

function object(input: unknown): input is Record<string, unknown> {
  return Boolean(input && typeof input === 'object' && !Array.isArray(input))
}

function readAttributes(type: string, attrs: unknown): DocumentNode['attrs'] {
  if (type === 'heading') {
    if (
      !object(attrs) ||
      Object.keys(attrs).length !== 1 ||
      (attrs.level !== 1 && attrs.level !== 2)
    )
      invalid()
    return { level: attrs.level }
  }
  if (type === 'orderedList' && attrs !== undefined) {
    if (
      !object(attrs) ||
      Object.keys(attrs).some((key) => key !== 'start' && key !== 'type') ||
      typeof attrs.start !== 'number' ||
      !Number.isInteger(attrs.start) ||
      attrs.start < 1 ||
      attrs.start > 9999 ||
      (attrs.type !== null && attrs.type !== undefined)
    )
      invalid()
    return { start: attrs.start }
  }
  if (attrs !== undefined) invalid()
  return undefined
}

export function parseNotebookDocument(input: unknown): { document: DocumentNode; text: string } {
  let count = 0
  const text: string[] = []
  function node(value: unknown, allowed: readonly string[], depth: number): DocumentNode {
    count += 1
    if (
      count > 2000 ||
      depth > 12 ||
      !object(value) ||
      Object.keys(value).some((key) => !NODE_KEYS.has(key)) ||
      typeof value.type !== 'string' ||
      !allowed.includes(value.type)
    )
      invalid()
    const type = value.type
    const attrs = readAttributes(type, value.attrs)
    if (type === 'text') {
      if (
        typeof value.text !== 'string' ||
        !value.text ||
        value.text.includes('\0') ||
        value.content !== undefined
      )
        invalid()
      const marks: { type: string }[] = []
      if (value.marks !== undefined) {
        if (!Array.isArray(value.marks) || value.marks.length > MARKS.size) invalid()
        for (const mark of value.marks) {
          if (
            !object(mark) ||
            typeof mark.type !== 'string' ||
            !MARKS.has(mark.type) ||
            Object.keys(mark).length !== 1 ||
            marks.some((prior) => prior.type === mark.type)
          )
            invalid()
          marks.push({ type: mark.type })
        }
      }
      text.push(value.text)
      return { type, text: value.text, ...(marks.length ? { marks } : {}) }
    }
    if (value.text !== undefined || value.marks !== undefined) invalid()
    if (value.content !== undefined && !Array.isArray(value.content)) invalid()
    const children = value.content ?? []
    if (type === 'hardBreak' && children.length) invalid()
    if (['doc', 'bulletList', 'orderedList', 'listItem'].includes(type) && !children.length)
      invalid()
    const content = children.map((child: unknown) => node(child, CONTENT[type], depth + 1))
    if (type === 'listItem' && content[0]?.type !== 'paragraph') invalid()
    return { type, ...(attrs ? { attrs } : {}), ...(content.length ? { content } : {}) }
  }
  const document = node(input, ['doc'], 0)
  if (Buffer.byteLength(JSON.stringify(document)) > MAX_BYTES) {
    throw new BadRequestException('Notebook page exceeds the saved size limit')
  }
  return { document, text: text.join(' ') }
}
