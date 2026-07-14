import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ResourceStatus } from '../../../generated/prisma/enums';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';

export class ListOperationalSchedulesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ResourceStatus)
  status?: ResourceStatus | undefined;

  @IsOptional()
  @IsUUID()
  unitId?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string | undefined;
}
