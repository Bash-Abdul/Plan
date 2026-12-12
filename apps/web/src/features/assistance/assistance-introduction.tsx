import { Link } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { Card } from '../../shared/ui/planner-ui'

export function AssistanceIntroduction() {
  const introduction = usePlannerQuery<{ show: boolean }>('assistance', '/assistance/introduction')
  const dismiss = usePlannerWrite('assistance')
  if (!introduction.data?.show) return null

  return (
    <Card title="A little help from Dayfold" className="stack">
      <p>Dayfold can bring upcoming deadlines, payments and routines to your attention.</p>
      <p className="muted">
        Choose Essential, Balanced or Detailed in Notifications. Pick your channels there, or turn
        assistance off whenever you like.
      </p>
      <div className="form-actions">
        <button
          type="button"
          className="pill"
          disabled={dismiss.isPending}
          onClick={() =>
            dismiss.mutate({ path: '/assistance/introduction/dismiss', method: 'POST' })
          }
        >
          Dismiss
        </button>
        <Link className="pill primary" to="/settings/notifications">
          Assistance settings
        </Link>
      </div>
      {dismiss.error && <ErrorNotice error={dismiss.error} />}
    </Card>
  )
}
