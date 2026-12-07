export interface BusinessInfo {
  legalName: string;
  representative: string;
  registrationNumber: string;
  address: string;
  email: string;
}

declare global {
  interface Window {
    LIANA_BUSINESS_INFO: BusinessInfo;
  }
}

export const BUSINESS_INFO: BusinessInfo = {
  legalName: 'Liana Labs',
  representative: 'TBD',
  registrationNumber: 'TBD',
  address: 'TBD',
  email: 'lianalabs.admin@gmail.com',
};
