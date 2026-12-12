import { IsInt, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator'

export class PushSubscriptionInput {
  @IsString() @MaxLength(2048) declare endpoint: string
  @Matches(/^[A-Za-z0-9_-]{22}$/) declare auth: string
  @Matches(/^[A-Za-z0-9_-]{87}$/) declare p256dh: string
  @ValidateIf((_, value: unknown) => value !== null)
  @IsInt()
  @Min(1)
  declare expirationTime: number | null
}

export class PushDeviceParams {
  @Matches(/^[a-f0-9]{64}$/) declare id: string
}
