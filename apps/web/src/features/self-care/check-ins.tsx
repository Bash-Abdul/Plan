import { Droplet, Minus, Plus } from 'lucide-react'
import { useId } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { usePlannerWrite } from '../../shared/api/planner-queries'

export interface CheckIn {
  date: string
  mood: number | null
  energy: number | null
  water: number | null
}

const moods = ['Low', 'Meh', 'Okay', 'Good', 'Bright']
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
      <fieldset
        className="tracker-group"
        disabled={write.isPending}
        aria-labelledby={heading + '-water'}
      >
        <div className="tracker-heading">
          <h3 id={heading + '-water'}>Water</h3>
          <div className="tracker-meta">
            <span>
              {water} of {waterGoal} glasses
            </span>
            <div className="tracker-water-extra">
              <button
                className="round"
                type="button"
                aria-label="Remove a glass of water"
                disabled={water === 0}
                onClick={() => update('water', water - 1)}
              >
                <Minus size={13} aria-hidden="true" />
              </button>
              <button
                className="round"
                type="button"
                aria-label="Add a glass of water"
                disabled={water === 30}
                onClick={() => update('water', water + 1)}
              >
                <Plus size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        <div className="tracker-water">
          {glasses.map((glass) => (
            <button
              key={glass}
              type="button"
              aria-label={'Set water to ' + glass + (glass === 1 ? ' glass' : ' glasses')}
              aria-pressed={water >= glass}
              onClick={() => update('water', water === glass ? glass - 1 : glass)}
            >
              <Droplet
                size={17}
                aria-hidden="true"
                fill={water >= glass ? 'currentColor' : 'none'}
              />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset
        className="tracker-group"
        disabled={write.isPending}
        aria-labelledby={heading + '-mood'}
      >
        <div className="tracker-heading">
          <h3 id={heading + '-mood'}>Mood</h3>
        </div>
        <div className="tracker-scale">
          {moods.map((mood, index) => (
            <button
              type="button"
              key={mood}
              aria-pressed={checkIn?.mood === index + 1}
              onClick={() => update('mood', checkIn?.mood === index + 1 ? null : index + 1)}
            >
              {mood}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset
        className="tracker-group"
        disabled={write.isPending}
        aria-labelledby={heading + '-energy'}
      >
        <div className="tracker-heading">
          <h3 id={heading + '-energy'}>Energy</h3>
          {checkIn?.energy && <small className="tracker-meta">{checkIn.energy} of 5</small>}
        </div>
        <div className="tracker-scale">
          {levels.map((level) => (
            <button
              type="button"
              key={level}
              aria-label={'Energy ' + level + ' of 5'}
              aria-pressed={checkIn?.energy === level}
              onClick={() => update('energy', checkIn?.energy === level ? null : level)}
            >
              {level}
            </button>
          ))}
        </div>
      </fieldset>
      {write.error && <ErrorNotice error={write.error} />}
    </>
  )
}
