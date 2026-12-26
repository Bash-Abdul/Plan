import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Dumbbell,
  Heart,
  ListChecks,
  NotebookPen,
  Repeat2,
  ShoppingBasket,
  Sun,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Loading, RequestFailure } from '../../app/feedback'
import mascotSheet from '../../assets/dayfold-tour-mascot.webp'
import { isModuleAvailable, MODULES, useModules } from './workspace-api'
import type { ModuleId, ModuleSetting } from './workspace-api'
import { useWorkspace } from './workspace-context'
import './workspace-tour.css'

interface TourStop {
  id: string
  title: string
  heading: string
  guide: string
  example: string
  detail: string
  icon: LucideIcon
  tone: 'honey' | 'sky' | 'rose' | 'lilac' | 'peach'
}

const today: TourStop = {
  id: 'today',
  title: 'Today',
  heading: 'Start with Today',
  guide: 'I’ll meet you here every day. See what you’ve planned, then check things off as you go.',
  example: 'A look at your day',
  detail: 'Schedule, progress and what’s coming up',
  icon: Sun,
  tone: 'peach',
}

type ModuleStop = Omit<TourStop, 'id' | 'title'>
const moduleStops: Partial<Record<ModuleId, ModuleStop>> = {
  tasks: {
    heading: 'Give your to-dos a home',
    guide: 'Add a task, pick a day to work on it, and give it a separate deadline if it needs one.',
    example: 'Book a haircut',
    detail: 'Work on it Friday · Due Sunday',
    icon: ListChecks,
    tone: 'honey',
  },
  calendar: {
    heading: 'See where your time goes',
    guide:
      'Plan events and see your scheduled tasks alongside them. Switch between month, week and day views.',
    example: 'Coffee with a friend',
    detail: 'Saturday · 10:00–11:00',
    icon: CalendarDays,
    tone: 'sky',
  },
  groceries: {
    heading: 'Take a list to the shop',
    guide: 'Add what you need, mark items as purchased, and reuse lists when you shop again.',
    example: 'Weekend groceries',
    detail: 'Shopping lists and weekly meal planning',
    icon: ShoppingBasket,
    tone: 'peach',
  },
  'self-care': {
    heading: 'Make time for yourself',
    guide:
      'Put the little things you do for yourself into a routine. Check each step off at your own pace.',
    example: 'Slow morning',
    detail: 'Stretch · Open the blinds · Make tea',
    icon: Heart,
    tone: 'rose',
  },
  fitness: {
    heading: 'Make a little time to move',
    guide:
      'Plan a workout or log an activity you already did. Your log keeps a record of what you actually did.',
    example: 'An evening walk',
    detail: 'Workout plans, activity logs and weekly goals',
    icon: Dumbbell,
    tone: 'sky',
  },
  notebook: {
    heading: 'Keep a place for your thoughts',
    guide:
      'Group pages in notebooks and format them with headings and lists. Your edits save as you go.',
    example: 'Ideas for the weekend',
    detail: 'Notebooks and searchable pages',
    icon: NotebookPen,
    tone: 'lilac',
  },
  money: {
    heading: 'See where your money goes',
    guide: 'Record what comes in, track what goes out, and set a budget for the month.',
    example: 'Monthly budget',
    detail: 'Income, spending and bills',
    icon: Wallet,
    tone: 'honey',
  },
  rules: {
    heading: 'Keep a promise to yourself',
    guide:
      'Write down a personal commitment or set up a repeating habit you can check off each time.',
    example: 'Read for 10 minutes',
    detail: 'Repeats daily',
    icon: Repeat2,
    tone: 'lilac',
  },
}

export function WorkspaceTour({
  modules,
  onReturn,
  onFinish,
  busy = false,
}: {
  modules: ModuleSetting[]
  onReturn: () => void
  onFinish: () => void
  busy?: boolean
}) {
  const [index, setIndex] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const stops = [
    today,
    ...modules.flatMap(({ moduleId, enabled, displayLabel }) => {
      const details = moduleStops[moduleId]
      return enabled && isModuleAvailable(moduleId) && details
        ? [{ ...details, id: moduleId, title: displayLabel ?? MODULES[moduleId] }]
        : []
    }),
  ]
  const current = Math.min(index, stops.length - 1)
  const stop = stops[current]
  const last = current === stops.length - 1
  const Icon = stop.icon
  const pose = current === 0 ? 'wave' : last ? 'smile' : 'point'

  useEffect(() => {
    headingRef.current?.focus()
  }, [current, stop.id])

  return (
    <section className="workspace-tour" data-tone={stop.tone} aria-label="Dayfold workspace tour">
      <div className="tour-progress">
        <strong>{stop.title}</strong>
        <span>
          Stop {current + 1} of {stops.length}
        </span>
        <progress value={current + 1} max={stops.length} aria-label="Tour progress" />
      </div>
      <div className="tour-scene" key={stop.id}>
        <span
          className="tour-mascot"
          data-pose={pose}
          aria-hidden="true"
          style={{ backgroundImage: 'url(' + mascotSheet + ')' }}
        />
        <div className="tour-bubble">
          <h2 ref={headingRef} tabIndex={-1}>
            {stop.heading}
          </h2>
          <p>{stop.guide}</p>
          <div className="tour-example">
            <Icon size={22} aria-hidden="true" />
            <div>
              <strong>{stop.example}</strong>
              <p>{stop.detail}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="tour-actions">
        <button
          type="button"
          className="pill"
          disabled={busy}
          onClick={() => (current ? setIndex(current - 1) : onReturn())}
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
        <div>
          {!last && (
            <button type="button" className="pill" disabled={busy} onClick={onFinish}>
              Skip tour
            </button>
          )}
          <button
            type="button"
            className="pill primary"
            disabled={busy}
            onClick={() => (last ? onFinish() : setIndex(current + 1))}
          >
            {busy ? 'Saving…' : last ? 'Finish tour' : 'Next'}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}

export function WorkspaceTourPage() {
  const { account } = useWorkspace()
  const modules = useModules(account.id)
  const navigate = useNavigate()
  const close = () => void navigate('/settings/profile#capabilities')
  if (modules.isPending) return <Loading label="Loading your tour…" />
  if (!modules.data) {
    return <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
  }
  return <WorkspaceTour modules={modules.data.modules} onReturn={close} onFinish={close} />
}
