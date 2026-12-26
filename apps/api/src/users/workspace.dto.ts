import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsDefined,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'

import { LIFE_SPACE_IDS, MODULE_IDS, THEMES } from './workspace.types.js'
import type { LifeSpaceId, ModuleIdentifier } from './workspace.types.js'

const CURRENCIES = Intl.supportedValuesOf('currency')

export class UpdatePreferences {
  @ApiPropertyOptional({ example: 'Europe/London' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  timezone?: string

  @ApiPropertyOptional({ example: 'en-GB' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  locale?: string

  @ApiPropertyOptional({ example: 'GBP' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(CURRENCIES)
  currency?: string

  @ApiPropertyOptional({ enum: THEMES })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(THEMES)
  theme?: (typeof THEMES)[number]

  @ApiPropertyOptional({ minimum: 0, maximum: 6, description: 'Sunday is 0' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(6)
  firstDayOfWeek?: number
}

class ModuleSetting {
  @ApiProperty({ enum: MODULE_IDS })
  @IsIn(MODULE_IDS)
  declare moduleId: ModuleIdentifier

  @ApiProperty()
  @IsBoolean()
  declare enabled: boolean

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 60 })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(60)
  @Matches(/\S/u)
  displayLabel?: string | null
}

export class ReplaceModules {
  @ApiProperty({ type: [ModuleSetting], description: 'All eight modules in navigation order' })
  @IsDefined()
  @IsArray()
  @ArrayMinSize(MODULE_IDS.length)
  @ArrayMaxSize(MODULE_IDS.length)
  @ArrayUnique((item: ModuleSetting | null) => item?.moduleId)
  @ValidateNested({ each: true })
  @Type(() => ModuleSetting)
  declare modules: ModuleSetting[]
}

export class UpdateLifeSpaces {
  @ApiProperty({ enum: LIFE_SPACE_IDS, isArray: true })
  @IsArray()
  @ArrayMaxSize(LIFE_SPACE_IDS.length)
  @ArrayUnique()
  @IsIn(LIFE_SPACE_IDS, { each: true })
  declare visible: LifeSpaceId[]
}
