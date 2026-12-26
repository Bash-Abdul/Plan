import { Annoyed, Droplet, Frown, Meh, Minus, Plus, Smile, SmilePlus, Zap } from 'lucide-react'
import { useId } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'
import './check-ins.css'

export interface CheckIn {
  date: string
  mood: number | null
  energy: number | null
  water: number | null
}

const moods = [
  { label: 'Low', icon: Frown },
  { label: 'Meh', icon: Annoyed },
  { label: 'Okay', icon: Meh },
  { label: 'Good', icon: Smile },
  { label: 'Bright', icon: SmilePlus },
]
const levels = [1, 2, 3, 4, 5]
const waterGoal = 8
const glasses = Array.from({ length: waterGoal }, (_, index) => index + 1)

export function CheckInTrackers({ day, checkIn }: { day: string; checkIn: CheckIn | null }) {
  const write = usePlannerWrite('self-care')
  const heading = useId()
  const water = checkIn?.water ?? 0

  function update(metric: 'water' | 'mood' | 'energy', value: number | null): void {
    if (write.isPending) return
    write.mutate({
      path: '/self-care/check-ins/' + day,
      method: 'PATCH',
      body: { [metric]: value },
    })
  }

  return (
    <>
      <div className="check-in-grid">
        <fieldset
          className="check-in-metric"
          disabled={write.isPending}
          aria-labelledby={heading + '-water'}
        >
          <h3 id={heading + '-water'}>
            <Droplet size={22} aria-hidden="true" />
            Water
          </h3>
          <p>
            {water} of {waterGoal} glasses
          </p>
          <div className="water-steps">
            <button
              type="button"
              className="pill today-outline"
              aria-label="Remove a glass of water"
              disabled={water === 0}
              onClick={() => update('water', water - 1)}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pill today-outline"
              aria-label="Add a glass of water"
              disabled={water === 30}
              onClick={() => update('water', water + 1)}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          <details className="water-amount">
            <summary>Set amount</summary>
            <div className="water-amount-options">
              {glasses.map((glass) => (
                <button
                  type="button"
                  key={glass}
                  aria-label={'Set water to ' + glass + (glass === 1 ? ' glass' : ' glasses')}
                  aria-pressed={water >= glass}
                  onClick={() => update('water', water === glass ? glass - 1 : glass)}
                >
                  {glass}
                </button>
              ))}
            </div>
          </details>
        </fieldset>
        <fieldset
          className="check-in-metric"
          disabled={write.isPending}
          aria-labelledby={heading + '-mood'}
        >
          <h3 id={heading + '-mood'}>
            <Smile size={22} aria-hidden="true" />
            Mood
          </h3>
          <div className="check-in-moods">
            {moods.map(({ label, icon: Icon }, index) => (
              <button
                type="button"
                key={label}
                title={label}
                aria-label={label}
                aria-pressed={checkIn?.mood === index + 1}
                onClick={() => update('mood', checkIn?.mood === index + 1 ? null : index + 1)}
              >
                <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset
          className="check-in-metric"
          disabled={write.isPending}
          aria-labelledby={heading + '-energy'}
        >
          <h3 id={heading + '-energy'}>
            <Zap size={22} aria-hidden="true" />
            Energy
          </h3>
          <div className="check-in-energy">
            {levels.map((level) => (
              <button
                type="button"
                key={level}
                title={level + ' of 5'}
                aria-label={'Energy ' + level + ' of 5'}
                aria-pressed={checkIn?.energy === level}
                data-filled={(checkIn?.energy ?? 0) >= level}
                onClick={() => update('energy', checkIn?.energy === level ? null : level)}
              >
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          {checkIn?.energy && <p>{checkIn.energy} of 5</p>}
        </fieldset>
      </div>
      {write.error && <ErrorNotice error={write.error} />}
    </>
  )
}
