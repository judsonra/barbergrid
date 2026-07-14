import { Body, Controller, Post } from '@nestjs/common';
import type { IOnboardingResponse } from '@barbershop/contracts';
import { IAuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import { OnboardingService } from './onboarding.service';

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post()
  create(
    @CurrentUser() user: IAuthenticatedUser,
    @Body() dto: CreateOnboardingDto,
  ): Promise<IOnboardingResponse> {
    return this.onboardingService.createTenant(user, dto);
  }
}
