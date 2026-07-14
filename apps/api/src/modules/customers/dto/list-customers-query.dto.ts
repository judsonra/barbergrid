import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';

export class ListCustomersQueryDto extends PaginationQueryDto {
  /** Busca por nome, telefone ou e-mail (case-insensitive). */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string | undefined;
}
