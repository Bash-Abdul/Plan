import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock3,
  CreditCard,
  Dumbbell,
  HeartPulse,
  Repeat2,
  ShoppingBasket,
  Target,
  Utensils,
} from 'lucide-react'
import type { ScheduleKind } from './schedule-api'

export const activityIcons = {
  event: CalendarDays,
  task: CheckSquare,
  deadline: Clock3,
  habit: Target,
  commitment: CalendarDays,
  routine: Repeat2,
  activity: HeartPulse,
  workout: Dumbbell,
  shopping: ShoppingBasket,
  meal: Utensils,
  bill: CreditCard,
  review: BookOpen,
} satisfies Record<ScheduleKind, typeof CalendarDays>
