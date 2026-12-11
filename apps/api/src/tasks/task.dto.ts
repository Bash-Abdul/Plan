import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { DATE_PATTERN, TIME_PATTERN } from '../planner/dates.js'
import { RepeatInput } from '../recurrence/recurrence.dto.js'
import { PRIORITIES } from './task.types.js'
import type { TaskPriority } from './task.types.js'

export class WriteTask {
  @IsString() @MaxLength(120) declare title: string
  @IsOptional() @IsString() @MaxLength(4000) description?: string | null
  @IsOptional() @IsIn(PRIORITIES) priority?: TaskPriority
  @IsOptional() @Matches(DATE_PATTERN) scheduledDate?: string | null
  @IsOptional() @Matches(TIME_PATTERN) scheduledTime?: string | null
  @IsOptional() @Matches(DATE_PATTERN) deadline?: string | null
  @IsOptional() @IsUUID() categoryId?: string | null
  @IsOptional() @IsString() @MaxLength(60) categoryName?: string | null
  @IsOptional() @ValidateNested() @Type(() => RepeatInput) repeat?: RepeatInput
}

export class TasksQuery {
  @IsOptional() @Matches(DATE_PATTERN) from?: string
  @IsOptional() @Matches(DATE_PATTERN) to?: string
  @IsOptional() @IsUUID() categoryId?: string
  @IsOptional() @IsIn(['open', 'completed']) status?: 'open' | 'completed'
  @IsOptional() @IsIn(['schedule', 'deadline']) sort?: 'schedule' | 'deadline'
  @IsOptional() @Matches(DATE_PATTERN) carryForward?: string
  @Type(() => Number) @IsInt() @Min(0) @Max(10000) offset = 0
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 50
}

export class TaskCategoryInput {
  @IsString() @MaxLength(60) declare name: string
}

export class TaskCompletion {
  @IsBoolean() declare completed: boolean
}

export class TaskMove {
  @Matches(DATE_PATTERN) declare date: string
}

export class SubtaskInput {
  @IsString() @MaxLength(120) declare title: string
}
