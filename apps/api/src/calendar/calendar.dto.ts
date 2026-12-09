import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'
import { RepeatInput } from '../recurrence/recurrence.dto.js'
import { LOCAL_TIME_PATTERN } from '../planner/timezones.js'

export class CalendarRange {
  @Matches(DATE_PATTERN) declare from: string
  @Matches(DATE_PATTERN) declare to: string
}

export class WriteEvent {
  @IsString() @MaxLength(120) declare title: string
  @IsOptional() @IsString() @MaxLength(4000) description?: string | null
  @IsOptional() @IsString() @MaxLength(60) category?: string | null
  @IsOptional() @ValidateNested() @Type(() => RepeatInput) repeat?: RepeatInput
  @IsBoolean() declare allDay: boolean
  @IsOptional() @Matches(DATE_PATTERN) startsOn?: string | null
  @IsOptional() @Matches(DATE_PATTERN) endsOn?: string | null
  @IsOptional() @Matches(LOCAL_TIME_PATTERN) localStart?: string | null
  @IsOptional() @Matches(LOCAL_TIME_PATTERN) localEnd?: string | null
  @IsOptional() @IsString() @MaxLength(100) timezone?: string | null
}
