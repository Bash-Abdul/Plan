import {
  Allow,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator'
import { DATE_PATTERN } from '../planner/dates.js'

export class NotebookTitle {
  @IsString() @MaxLength(120) declare title: string
}
export class FindPages {
  @IsOptional() @IsString() @MaxLength(80) q?: string
}
export class UpdatePage extends NotebookTitle {
  @IsInt() @Min(1) declare revision: number
  @Allow() declare document: unknown
}

export class UpdateReview {
  @IsOptional() @Matches(DATE_PATTERN) date?: string | null
  @IsOptional() @IsBoolean() completed?: boolean
}
