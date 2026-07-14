import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ResourceStatus } from '../../../generated/prisma/enums';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';

export class ListServicesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ResourceStatus)
  status?: ResourceStatus | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string | undefined;
}
