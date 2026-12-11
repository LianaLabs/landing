export interface BusinessInfo {
  legalName: string;
  representative: string;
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
  representative: 'Sungwon Choi',
  address: 'Teheran-ro 70-gil, Gangnam-gu, Seoul',
  email: 'boyd@lianalabs.org',
};
