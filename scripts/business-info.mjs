// business-info.ts is the single source for company details shown on the
// site. It is written as plain data (one interface + one const) so this
// transform can produce the classic script the page loads:
// strip the interface, drop `export`, expose the object on window.
export function businessInfoToClassicScript(source) {
  const withoutDeclare = source.replace(/^declare global \{[\s\S]*?^\}\n/gm, '');
  const withoutInterface = withoutDeclare.replace(/^export interface \w+ \{[\s\S]*?^\}\n/gm, '');
  const withoutExport = withoutInterface.replace(
    'export const BUSINESS_INFO: BusinessInfo =',
    'const BUSINESS_INFO =',
  );
  return `${withoutExport.trimEnd()}\nwindow.LIANA_BUSINESS_INFO = BUSINESS_INFO;\n`;
}
