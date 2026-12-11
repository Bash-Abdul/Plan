import { IsInt, IsString, Max, MaxLength, Min } from 'class-validator'

export class WriteCareProduct {
  @IsString() @MaxLength(120) declare name: string
  @IsInt() @Min(0) @Max(9999) declare stock: number
}

export interface CareProduct {
  id: string
  name: string
  stock: number
}
