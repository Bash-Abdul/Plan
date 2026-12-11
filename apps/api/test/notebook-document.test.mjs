import { parseNotebookDocument } from '../dist/notebook/notebook-document.js'

test('normalises ordered lists and preserves markup-like input as literal text', () => {
  const text = '<img src=x>'
  const document = {
    type: 'doc',
    content: [
      {
        type: 'orderedList',
        attrs: { start: 3, type: null },
        content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
        ],
      },
    ],
  }
  const result = parseNotebookDocument(document)
  expect(result.text).toBe(text)
  expect(result.document.content[0].attrs).toEqual({ start: 3 })
})

test('rejects formatting attributes and documents above the byte limit', () => {
  function withText(textNode) {
    return { type: 'doc', content: [{ type: 'paragraph', content: [textNode] }] }
  }

  expect(() =>
    parseNotebookDocument(
      withText({
        type: 'text',
        text: 'Hello',
        marks: [{ type: 'bold', attrs: { emphasis: true } }],
      }),
    ),
  ).toThrow('Unsupported notebook document')
  expect(() => parseNotebookDocument(withText({ type: 'text', text: 'é'.repeat(13_000) }))).toThrow(
    'Notebook page exceeds the saved size limit',
  )
})
