export interface IOnboardingRequest {
  tenantName: string;
  unitName: string;
}

export interface IOnboardingResponse {
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
  unit: {
    id: string;
    name: string;
  };
  profile: {
    id: string;
    role: string;
  };
}
