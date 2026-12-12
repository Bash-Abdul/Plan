import { useState } from 'react'
import mascot from '../../assets/dayfold-mascot.png'
import { SignOut } from '../../app/layouts'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { ModuleForm } from './module-form'
import { WorkspaceTour } from './workspace-tour'
import { useCompleteOnboarding, useModules } from './workspace-api'
import { useWorkspace } from './workspace-context'

export function OnboardingPage() {
  const { account } = useWorkspace()
  const modules = useModules(account.id)
  const [showTour, setShowTour] = useState(false)
  const completion = useCompleteOnboarding(account.id)
  if (showTour && modules.data) {
    return (
      <div className="onboarding-card stack">
        <h1 className="visually-hidden">Welcome to Dayfold</h1>
        <WorkspaceTour
          modules={modules.data.modules}
          onReturn={() => setShowTour(false)}
          onFinish={() => completion.mutate()}
          busy={completion.isPending}
        />
        <p className="muted">
          You can adjust automatic assistance anytime in Notifications settings.
        </p>
        {completion.error && <ErrorNotice error={completion.error} />}
      </div>
    )
  }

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
        <ModuleForm
          initial={modules.data.modules}
          accountId={account.id}
          onContinue={() => setShowTour(true)}
        />
      ) : (
        <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
      )}
      <div className="onboarding-signout">
        <SignOut />
      </div>
    </section>
  )
}
