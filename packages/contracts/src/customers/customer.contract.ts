export interface ICustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateCustomerRequest {
  name: string;
  email?: string | undefined;
  phone?: string | undefined;
  notes?: string | undefined;
}

export type IUpdateCustomerRequest = Partial<ICreateCustomerRequest>;
