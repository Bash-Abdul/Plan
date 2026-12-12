import { ArrowUpRight, BellDot } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerQuery } from '../../shared/api/planner-queries'
import { Card } from '../../shared/ui/planner-ui'

interface Insight {
  key: string
  kind: string
  title: string
  href: string
}

export function TodayInsights() {
  const query = usePlannerQuery<{ items: Insight[] }>('assistance', '/assistance/insights')
  const items = query.data?.items
  if (!items?.length && !query.error) return null

  return (
    <Card
      title={
        <>
          <BellDot size={17} aria-hidden="true" /> Needs your attention
        </>
      }
    >
      {query.error && <ErrorNotice error={query.error} />}
      {Boolean(items?.length) && (
        <ul className="notification-list">
          {items?.map(({ key, title, href }) => (
            <li key={key} className="row">
              <Link to={href} className="row-title scheduled-link">
                {title}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
