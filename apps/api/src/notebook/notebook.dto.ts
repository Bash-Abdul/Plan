import { Allow, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator'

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
