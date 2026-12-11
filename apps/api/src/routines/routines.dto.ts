import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { DATE_PATTERN, TIME_PATTERN } from '../planner/dates.js'
import { RepeatInput } from '../recurrence/recurrence.dto.js'
import { RULE_KINDS } from './routines.types.js'
import type { RuleKind } from './routines.types.js'

export class RulesRange {
  @Matches(DATE_PATTERN) declare from: string
  @Matches(DATE_PATTERN) declare to: string
  @IsIn(['rules', 'self-care']) declare section: 'rules' | 'self-care'
}

export class StepDraft {
  @IsOptional() @IsUUID() id?: string
  @IsString() @MaxLength(120) declare label: string
  @IsOptional() @IsString() @MaxLength(500) note?: string | null
}

export class WriteRule {
  @IsIn(RULE_KINDS) declare kind: RuleKind
  @IsString() @MaxLength(120) declare title: string
  @IsOptional() @IsString() @MaxLength(4000) description?: string | null
  @IsOptional() @IsString() @MaxLength(60) category?: string | null
  @IsOptional() @Matches(DATE_PATTERN) startDate?: string | null
  @IsOptional() @Matches(TIME_PATTERN) time?: string | null
  @IsOptional() @ValidateNested() @Type(() => RepeatInput) repeat?: RepeatInput
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => StepDraft)
  steps?: StepDraft[]
}

export class SetStepCompletion {
  @IsBoolean() declare completed: boolean
}
