import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator'
import { TIME_PATTERN } from '../planner/dates.js'
import { MODULE_IDS } from '../users/workspace.types.js'
import type { ModuleIdentifier } from '../users/workspace.types.js'
import { FREQUENCIES, LEVELS } from './assistance.types.js'
import type { AssistancePreferences } from './assistance.types.js'

export class WriteAssistancePreferences implements AssistancePreferences {
  @IsBoolean() declare enabled: boolean
  @IsIn(LEVELS) declare level: AssistancePreferences['level']
  @IsIn(FREQUENCIES) declare frequency: AssistancePreferences['frequency']
  @IsArray()
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsIn(MODULE_IDS, { each: true })
  declare domains: ModuleIdentifier[]
  @ValidateIf((_, value: unknown) => value !== null) @Matches(TIME_PATTERN) declare morningAt:
    string | null
  @ValidateIf((_, value: unknown) => value !== null) @Matches(TIME_PATTERN) declare eveningAt:
    string | null
  @IsInt() @Min(0) @Max(6) declare weeklyDay: number
  @ValidateIf((_, value: unknown) => value !== null) @Matches(TIME_PATTERN) declare weeklyAt:
    string | null
  @IsBoolean() declare monthly: boolean
  @ValidateIf((_, value: unknown) => value !== null)
  @Matches(TIME_PATTERN)
  declare checkInAt: string | null
  @ValidateIf((_, value: unknown) => value !== null)
  @IsInt()
  @Min(0)
  @Max(100)
  declare stockThreshold: number | null
  @ValidateIf((_, value: unknown) => value !== null) @Matches(TIME_PATTERN) declare quietStart:
    string | null
  @ValidateIf((_, value: unknown) => value !== null) @Matches(TIME_PATTERN) declare quietEnd:
    string | null
  @IsBoolean() declare inApp: boolean
  @IsBoolean() declare email: boolean
  @IsBoolean() declare emailBriefings: boolean
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsBoolean()
  declare detailedEmailBriefings: boolean
  @IsBoolean() declare emailDeadlines: boolean
  @IsBoolean() declare emailPayments: boolean
  @IsBoolean() declare push: boolean
}
