import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export type SortOrder = 'asc' | 'desc';

export class PaginationQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  pageSize: number = 20;

  /** Campo de ordenação; validado contra uma allowlist em cada serviço. */
  @IsOptional()
  @IsString()
  sortBy?: string | undefined;

  @IsOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsIn(['asc', 'desc'])
  sortOrder?: SortOrder | undefined;

  get skip(): number {
    return (this.page - 1) * this.pageSize;
  }

  /**
   * Cláusula orderBy segura: usa `sortBy` apenas se estiver na allowlist,
   * senão recai no campo padrão. Evita injeção de campos arbitrários.
   */
  orderBy<T extends string>(
    allowedFields: readonly T[],
    defaultField: T,
  ): Record<string, SortOrder> {
    const field =
      this.sortBy && (allowedFields as readonly string[]).includes(this.sortBy)
        ? this.sortBy
        : defaultField;
    return { [field]: this.sortOrder ?? 'asc' };
  }
}
