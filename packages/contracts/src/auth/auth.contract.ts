export interface IAuthProfile {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: string;
}

export interface IAuthMeResponse {
  sub: string;
  email?: string | undefined;
  name?: string | undefined;
  roles: string[];
  profile: IAuthProfile | null;
}
