import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator'
import { DATE_PATTERN, TIME_PATTERN } from '../planner/dates.js'

export class TrainingRange {
  @Matches(DATE_PATTERN) declare from: string
  @Matches(DATE_PATTERN) declare to: string
}

export class WriteWorkout {
  @IsString() @MaxLength(120) declare title: string
  @IsOptional() @IsString() @MaxLength(60) category?: string | null
  @Matches(DATE_PATTERN) declare date: string
  @IsOptional() @Matches(TIME_PATTERN) time?: string | null
  @IsInt() @Min(1) @Max(1440) declare duration: number
  @IsOptional() @IsString() @MaxLength(500) note?: string | null
}

export class WorkoutDate {
  @Matches(DATE_PATTERN) declare date: string
}

export class WorkoutGoalInput {
  @IsInt() @Min(1) @Max(30) declare count: number
}

export class MeasurementInput extends WorkoutDate {
  @IsString() @MaxLength(60) declare name: string
  @Matches(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?$/) declare amount: string
  @IsString() @MaxLength(30) declare unit: string
}
