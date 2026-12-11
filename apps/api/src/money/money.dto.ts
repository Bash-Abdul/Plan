import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'
import { RepeatInput } from '../recurrence/recurrence.dto.js'
import { MONEY_KINDS } from './money.types.js'
import type { MoneyKind } from './money.types.js'

const CURRENCIES = Intl.supportedValuesOf('currency')
const MINOR_PATTERN = /^(?:0|[1-9]\d{0,14})$/
const MONTH_PATTERN = /^\d{4}-(?:0[1-9]|1[0-2])$/

export class MoneyRange {
  @Matches(DATE_PATTERN) declare from: string
  @Matches(DATE_PATTERN) declare to: string
  @IsOptional() @Matches(MONTH_PATTERN) month?: string
}

export class WriteMoney {
  @IsIn(MONEY_KINDS) declare kind: MoneyKind
  @IsString() @MaxLength(120) declare title: string
  @IsOptional() @IsString() @MaxLength(60) category?: string | null
  @IsOptional() @IsString() @MaxLength(120) source?: string | null
  @Matches(DATE_PATTERN) declare date: string
  @IsOptional() @IsBoolean() automaticPayment?: boolean
  @IsIn(CURRENCIES) declare currency: string
  @Matches(MINOR_PATTERN) declare amountMinor: string
  @IsOptional() @IsObject() @Type(() => RepeatInput) @ValidateNested() repeat?: RepeatInput | null
}

export class WriteBudget {
  @Matches(MONTH_PATTERN) declare month: string
  @IsIn(CURRENCIES) declare currency: string
  @Matches(MINOR_PATTERN) declare amountMinor: string
}

export class WritePayment {
  @Matches(DATE_PATTERN) declare date: string
}
