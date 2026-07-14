import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { ICustomer, IPaginatedResponse } from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST)
  create(@Body() dto: CreateCustomerDto): Promise<ICustomer> {
    return this.customersService.create(dto);
  }

  @Get()
  list(@Query() query: ListCustomersQueryDto): Promise<IPaginatedResponse<ICustomer>> {
    return this.customersService.list(query);
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<ICustomer> {
    return this.customersService.findById(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
  ): Promise<ICustomer> {
    return this.customersService.update(id, dto);
  }
}
