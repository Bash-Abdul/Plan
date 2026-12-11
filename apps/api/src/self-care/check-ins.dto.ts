import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'

export class CheckInRange {
  @Matches(DATE_PATTERN) declare from: string
  @Matches(DATE_PATTERN) declare to: string
}

export class CheckInInput {
  @IsOptional() @IsInt() @Min(1) @Max(5) mood?: number | null
  @IsOptional() @IsInt() @Min(1) @Max(5) energy?: number | null
  @IsOptional() @IsInt() @Min(0) @Max(30) water?: number | null
}

export interface CheckIn {
  date: string
  mood: number | null
  energy: number | null
  water: number | null
}
