import mascot from '../../assets/dayfold-mascot.png'
import { SignOut } from '../../app/layouts'
import { Loading, RequestFailure } from '../../app/feedback'
import { ModuleForm } from './module-form'
import { useModules } from './workspace-api'
import { useWorkspace } from './workspace-context'

export function OnboardingPage() {
  const { account } = useWorkspace()
  const modules = useModules(account.id)
  return (
    <section className="onboarding-card stack">
      <div className="onboarding-intro">
        <div>
          <h1>Make Dayfold yours</h1>
          <p>Choose what you’d like to make room for.</p>
        </div>
        <img src={mascot} width={136} height={136} alt="" />
      </div>
      {modules.isPending ? (
        <Loading label="Loading your modules…" />
      ) : modules.data ? (
        <ModuleForm initial={modules.data.modules} accountId={account.id} onboarding />
      ) : (
        <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
      )}
      <div className="onboarding-signout">
        <SignOut />
      </div>
    </section>
  )
}
