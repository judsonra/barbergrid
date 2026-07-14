import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { JwtAuthGuard } from './jwt-auth.guard';
import { KeycloakJwtService } from './keycloak-jwt.service';

@Module({
  controllers: [AuthController],
  providers: [
    KeycloakJwtService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  exports: [KeycloakJwtService],
})
export class AuthModule {}
