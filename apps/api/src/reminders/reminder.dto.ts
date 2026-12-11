import { IsBoolean, IsIn, IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'
import { LOCAL_TIME_PATTERN } from '../planner/timezones.js'
import { REMINDER_SOURCES } from './reminder.types.js'
import type { ReminderSource } from './reminder.types.js'

export class ReminderSourceQuery {
  @IsIn(REMINDER_SOURCES) declare source: ReminderSource
  @IsUUID() declare sourceId: string
}

export class ReminderTiming {
  @IsOptional() @IsInt() @Min(0) @Max(10080) offsetMinutes?: number
  @IsOptional() @Matches(LOCAL_TIME_PATTERN) localTime?: string
  @IsOptional() @Matches(DATE_PATTERN) occurrenceDate?: string
  @IsBoolean() declare inApp: boolean
  @IsBoolean() declare email: boolean
}

export class WriteReminder extends ReminderTiming {
  @IsIn(REMINDER_SOURCES) declare source: ReminderSource
  @IsUUID() declare sourceId: string
}
