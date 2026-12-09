import { useState } from 'react'
import { RuleWorkspace } from '../rules/Rules'
import { Card, Empty, Segment } from '../../shared/ui/planner-ui'

export function SelfCare() {
  const [view, setView] = useState<'Routines' | 'Products'>('Routines')
  return (
    <>
      <div className="pagehead">
        <h1>Self-care</h1>
        <Segment values={['Routines', 'Products']} value={view} onChange={setView} />
      </div>
      {view === 'Routines' ? (
        <RuleWorkspace section="self-care" />
      ) : (
        <Card title="Product inventory">
          <Empty>Product inventory is unavailable in this release.</Empty>
        </Card>
      )}
    </>
  )
}
