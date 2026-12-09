import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'
import { FREQUENCIES, OCCURRENCE_STATES } from './recurrence.types.js'
import type { Frequency, OccurrenceState } from './recurrence.types.js'

export class RepeatInput {
  @IsIn(FREQUENCIES) declare frequency: Frequency
  @IsOptional() @Matches(DATE_PATTERN) until?: string | null
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weekdays?: number[]
}

export class SetOccurrence {
  @IsIn(OCCURRENCE_STATES) declare state: OccurrenceState
}
