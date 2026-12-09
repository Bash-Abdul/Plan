import { Link } from 'react-router'
import { Loading, RequestFailure } from '../../app/feedback'
import { ModuleForm } from '../workspace/module-form'
import { useModules } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'

export function WorkspacePage() {
  const { account } = useWorkspace()
  const modules = useModules(account.id)
  return (
    <section className="card stack">
      <div className="cardhead">
        <h2>Your modules</h2>
        <Link className="pill" to="/settings/tour">
          Take the tour
        </Link>
      </div>
      <p>Choose which modules appear in navigation, reorder them, or give them display names.</p>
      {modules.isPending ? (
        <Loading />
      ) : modules.data ? (
        <ModuleForm accountId={account.id} initial={modules.data.modules} />
      ) : (
        <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
      )}
    </section>
  )
}
