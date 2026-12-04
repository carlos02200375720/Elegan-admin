export type AdminProfile = {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  role?: string;
  [key: string]: unknown;
};

export type AdminProfileUpdate = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
};

