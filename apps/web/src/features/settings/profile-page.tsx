import { AccountData } from './account-data'
import { VerificationStatus } from '../auth/account-security'
import { SignOut } from '../../app/layouts'
import { useWorkspace } from '../workspace/workspace-context'

export function ProfilePage() {
  const { account } = useWorkspace()
  return (
    <section className="card stack">
      <h2>Profile</h2>
      <dl className="profile-details">
        <div>
          <dt>Name</dt>
          <dd>{account.name}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{account.email}</dd>
        </div>
      </dl>
      <VerificationStatus account={account} />
      <AccountData key={account.id} accountId={account.id} />
      <div>
        <SignOut />
      </div>
    </section>
  )
}
