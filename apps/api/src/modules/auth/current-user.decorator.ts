import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IAuthenticatedUser, IRequestWithUser } from './authenticated-user';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): IAuthenticatedUser => {
    const request = context.switchToHttp().getRequest<IRequestWithUser>();
    if (!request.user) {
      throw new Error('CurrentUser used on a route without authentication');
    }
    return request.user;
  },
);
