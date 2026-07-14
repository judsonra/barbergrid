import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums';
import { IAuthenticatedUser } from './authenticated-user';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  const buildContext = (user?: Partial<IAuthenticatedUser>): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  const setMetadata = (isPublic: boolean | undefined, roles: UserRole[] | undefined): void => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementationOnce(() => isPublic)
      .mockImplementationOnce(() => roles);
  };

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('allows public routes', () => {
    setMetadata(true, undefined);

    expect(guard.canActivate(buildContext())).toBe(true);
  });

  it('allows routes without role restriction', () => {
    setMetadata(undefined, undefined);

    expect(guard.canActivate(buildContext({ profile: null }))).toBe(true);
  });

  it('blocks users without tenant membership', () => {
    setMetadata(undefined, [UserRole.OWNER]);

    expect(() => guard.canActivate(buildContext({ profile: null }))).toThrow(ForbiddenException);
  });

  it('blocks users with insufficient role', () => {
    setMetadata(undefined, [UserRole.OWNER, UserRole.ADMIN]);
    const user = {
      profile: { role: UserRole.RECEPTIONIST },
    } as unknown as IAuthenticatedUser;

    expect(() => guard.canActivate(buildContext(user))).toThrow(ForbiddenException);
  });

  it('allows users with a permitted role', () => {
    setMetadata(undefined, [UserRole.OWNER, UserRole.ADMIN]);
    const user = {
      profile: { role: UserRole.ADMIN },
    } as unknown as IAuthenticatedUser;

    expect(guard.canActivate(buildContext(user))).toBe(true);
  });
});
