import { IsDefined, IsString, MaxLength } from 'class-validator';

export class PrepaidVerifyDto {
  @IsDefined()
  @IsString()
  @MaxLength(64)
  transactionUuid: string;
}
