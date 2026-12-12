import { render } from '@react-email/render'
import { createElement as element } from 'react'

type EmailLink = { label: string; url: string }

interface EmailTemplate {
  section: string
  title: string
  preview: string
  accent: 'account' | 'planner'
  text?: string
  lines?: readonly string[]
  action: EmailLink
  note?: string
  footerLinks?: readonly EmailLink[]
}

export function renderEmail(template: EmailTemplate): Promise<string> {
  const accent = template.accent === 'account' ? '#cd9486' : '#ca9656'
  return render(
    element(
      'html',
      { lang: 'en' },
      element(
        'body',
        {
          style: {
            margin: 0,
            backgroundColor: '#f2e9df',
            color: '#302822',
            fontFamily: 'Arial, sans-serif',
          },
        },
        element(
          'span',
          {
            hidden: true,
            style: { display: 'none', maxHeight: 0, overflow: 'hidden', opacity: 0 },
          },
          template.preview,
        ),
        element(
          'div',
          { style: { width: '100%', maxWidth: '580px', margin: '0 auto', padding: '32px 0' } },
          element(
            'div',
            {
              style: {
                margin: '0 12px',
                padding: '30px 26px',
                backgroundColor: '#fffaf4',
                borderTop: '5px solid ' + accent,
                borderRadius: '16px',
              },
            },
            element(
              'p',
              { style: { margin: '0 0 26px', fontSize: '23px', fontWeight: 700 } },
              'Dayfold',
            ),
            element(
              'p',
              {
                style: {
                  margin: '0 0 8px',
                  color: '#844832',
                  fontSize: '14px',
                  fontWeight: 700,
                },
              },
              template.section,
            ),
            element(
              'h1',
              {
                style: {
                  margin: '0 0 14px',
                  fontFamily: 'Georgia, serif',
                  fontSize: '32px',
                  lineHeight: 1.15,
                },
              },
              template.title,
            ),
            template.text
              ? element(
                  'p',
                  { style: { margin: 0, color: '#68594e', fontSize: '16px', lineHeight: 1.6 } },
                  template.text,
                )
              : null,
            template.lines?.length
              ? element(
                  'ul',
                  { style: { margin: 0, paddingLeft: '20px', color: '#68594e', lineHeight: 1.6 } },
                  template.lines.map((line, index) => element('li', { key: index }, line)),
                )
              : null,
            element(
              'p',
              { style: { margin: '24px 0 0' } },
              element(
                'a',
                {
                  href: template.action.url,
                  style: {
                    display: 'inline-block',
                    padding: '13px 22px',
                    borderRadius: '24px',
                    backgroundColor: '#523429',
                    color: '#fff8ef',
                    textDecoration: 'none',
                    fontSize: '15px',
                    fontWeight: 700,
                  },
                },
                template.action.label,
              ),
            ),
          ),
          template.note || template.footerLinks?.length
            ? element(
                'div',
                {
                  style: {
                    margin: '16px 24px 0',
                    color: '#68594e',
                    fontSize: '14px',
                    lineHeight: 1.6,
                  },
                },
                template.note ? element('p', { style: { margin: 0 } }, template.note) : null,
                template.footerLinks?.map(({ label, url }) =>
                  element(
                    'p',
                    { key: label, style: { margin: '4px 0' } },
                    element('a', { href: url, style: { color: '#523429' } }, label),
                  ),
                ),
              )
            : null,
        ),
      ),
    ),
  )
}
