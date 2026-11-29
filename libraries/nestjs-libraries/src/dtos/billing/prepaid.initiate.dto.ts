import { IsDefined, IsIn, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class PrepaidInitiateDto {
  @IsDefined()
  @IsString()
  provider: string;

  @IsIn(['STANDARD', 'PRO', 'TEAM', 'ULTIMATE'])
  billing: 'STANDARD' | 'PRO' | 'TEAM' | 'ULTIMATE';

  // Accepts 1 / "1", anything else fails the IsIn check
  @Transform(({ value }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? +value : value
  )
  @IsIn([1, 3, 12])
  periodMonths: 1 | 3 | 12;
}
