import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { IPaginatedResponse, IProfessional } from '@barbershop/contracts';
import { UserRole } from '../../generated/prisma/enums';
import { Roles } from '../auth/roles.decorator';
import { CreateProfessionalDto } from './dto/create-professional.dto';
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import { SetProfessionalServicesDto } from './dto/set-professional-services.dto';
import { SetProfessionalUnitsDto } from './dto/set-professional-units.dto';
import { UpdateProfessionalDto } from './dto/update-professional.dto';
import { ProfessionalsService } from './professionals.service';

@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.RECEPTIONIST, UserRole.PROFESSIONAL)
@Controller('professionals')
export class ProfessionalsController {
  constructor(private readonly professionalsService: ProfessionalsService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(@Body() dto: CreateProfessionalDto): Promise<IProfessional> {
    return this.professionalsService.create(dto);
  }

  @Get()
  list(@Query() query: ListProfessionalsQueryDto): Promise<IPaginatedResponse<IProfessional>> {
    return this.professionalsService.list(query);
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string): Promise<IProfessional> {
    return this.professionalsService.findById(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProfessionalDto,
  ): Promise<IProfessional> {
    return this.professionalsService.update(id, dto);
  }

  @Put(':id/units')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  setUnits(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetProfessionalUnitsDto,
  ): Promise<IProfessional> {
    return this.professionalsService.setUnits(id, dto);
  }

  @Put(':id/services')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  setServices(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetProfessionalServicesDto,
  ): Promise<IProfessional> {
    return this.professionalsService.setServices(id, dto);
  }

  @Post(':id/activate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  activate(@Param('id', ParseUUIDPipe) id: string): Promise<IProfessional> {
    return this.professionalsService.activate(id);
  }

  @Post(':id/deactivate')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  deactivate(@Param('id', ParseUUIDPipe) id: string): Promise<IProfessional> {
    return this.professionalsService.deactivate(id);
  }
}
