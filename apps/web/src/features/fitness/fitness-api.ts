export interface Workout {
  id: string
  title: string
  category: string | null
  date: string
  time: string | null
  duration: number
  note: string | null
}
export interface WorkoutPlan extends Workout {
  logged: boolean
  logId: string | null
}
export interface WorkoutLog extends Workout {
  planId: string | null
}
export interface Measurement {
  id: string
  name: string
  date: string
  amount: string
  unit: string
}
export interface TrainingPeriod {
  plans: WorkoutPlan[]
  logs: WorkoutLog[]
  measurements: Measurement[]
  goal: number
  stats: { planned: number; logged: number; minutes: number; activeDays: number }
  truncated: boolean
}
