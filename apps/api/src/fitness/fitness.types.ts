export interface Workout {
  title: string
  category: string | null
  date: string
  time: string | null
  duration: number
  note: string | null
}

export interface WorkoutPlan extends Workout {
  id: string
  logged: boolean
  logId: string | null
}

export interface WorkoutLog extends Workout {
  id: string
  planId: string | null
}

export interface Measurement {
  name: string
  date: string
  amount: string
  unit: string
}

export interface TrainingPeriod {
  plans: WorkoutPlan[]
  logs: WorkoutLog[]
  measurements: (Measurement & { id: string })[]
  goal: number
  stats: { planned: number; logged: number; minutes: number; activeDays: number }
  truncated: boolean
}

export interface DailyWorkouts {
  plans: WorkoutPlan[]
  completed: number
  total: number
  truncated: boolean
}
