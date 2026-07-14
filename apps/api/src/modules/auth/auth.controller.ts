import { Controller, Get } from '@nestjs/common';
import type { IAuthMeResponse } from '@barbershop/contracts';
import { IAuthenticatedUser } from './authenticated-user';
import { CurrentUser } from './current-user.decorator';

@Controller('auth')
export class AuthController {
  @Get('me')
  me(@CurrentUser() user: IAuthenticatedUser): IAuthMeResponse {
    return {
      sub: user.sub,
      email: user.email,
      name: user.name,
      roles: user.roles,
      profile: user.profile,
    };
  }
}
