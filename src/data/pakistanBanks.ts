export interface PakistanBank {
  code: string;
  shortLabel: string;
  name: string;
  category: 'Commercial' | 'Islamic' | 'Microfinance & Digital' | 'Specialized & Foreign';
  badgeBg: string;
  badgeText: string;
}

export const PAKISTAN_BANKS: PakistanBank[] = [
  // Major Commercial Banks
  { code: 'HBL', shortLabel: 'HBL', name: 'HABIB BANK LTD (HBL)', category: 'Commercial', badgeBg: '#007A4D', badgeText: '#FFFFFF' },
  { code: 'BAHL', shortLabel: 'BAHL', name: 'BANK AL HABIB LTD', category: 'Commercial', badgeBg: '#046A38', badgeText: '#FEF08A' },
  { code: 'UBL', shortLabel: 'UBL', name: 'UNITED BANK LTD (UBL)', category: 'Commercial', badgeBg: '#0052A5', badgeText: '#FFFFFF' },
  { code: 'MCB', shortLabel: 'MCB', name: 'MCB BANK LTD', category: 'Commercial', badgeBg: '#006838', badgeText: '#FFFFFF' },
  { code: 'ABL', shortLabel: 'ABL', name: 'ALLIED BANK LTD (ABL)', category: 'Commercial', badgeBg: '#1D4ED8', badgeText: '#FDE047' },
  { code: 'NBP', shortLabel: 'NBP', name: 'NATIONAL BANK OF PAKISTAN (NBP)', category: 'Commercial', badgeBg: '#115E3C', badgeText: '#FFFFFF' },
  { code: 'ALFALAH', shortLabel: 'BAFL', name: 'BANK ALFALAH LTD', category: 'Commercial', badgeBg: '#B91C1C', badgeText: '#FFFFFF' },
  { code: 'ASKARI', shortLabel: 'AKBL', name: 'ASKARI BANK LTD', category: 'Commercial', badgeBg: '#0F3D75', badgeText: '#FFFFFF' },
  { code: 'HABIBMETRO', shortLabel: 'HMB', name: 'HABIB METROPOLITAN BANK LTD', category: 'Commercial', badgeBg: '#166534', badgeText: '#FFFFFF' },
  { code: 'BOP', shortLabel: 'BOP', name: 'THE BANK OF PUNJAB (BOP)', category: 'Commercial', badgeBg: '#991B1B', badgeText: '#FEF08A' },
  { code: 'BOK', shortLabel: 'BOK', name: 'THE BANK OF KHYBER (BOK)', category: 'Commercial', badgeBg: '#047857', badgeText: '#FFFFFF' },
  { code: 'SINDHBANK', shortLabel: 'SNDB', name: 'SINDH BANK LTD', category: 'Commercial', badgeBg: '#0369A1', badgeText: '#FFFFFF' },
  { code: 'SONERI', shortLabel: 'SNBL', name: 'SONERI BANK LTD', category: 'Commercial', badgeBg: '#B45309', badgeText: '#FFFFFF' },
  { code: 'JSBL', shortLabel: 'JSBL', name: 'JS BANK LTD', category: 'Commercial', badgeBg: '#1E3A8A', badgeText: '#93C5FD' },
  { code: 'SILKBANK', shortLabel: 'SILK', name: 'SILKBANK LTD', category: 'Commercial', badgeBg: '#6D28D9', badgeText: '#FFFFFF' },
  { code: 'BANKMAKRAMAH', shortLabel: 'BML', name: 'BANK MAKRAMAH LTD (FORMER SUMMIT BANK)', category: 'Commercial', badgeBg: '#334155', badgeText: '#FFFFFF' },
  { code: 'SAMBA', shortLabel: 'SBL', name: 'SAMBA BANK LTD', category: 'Commercial', badgeBg: '#0F766E', badgeText: '#FFFFFF' },
  { code: 'SCB', shortLabel: 'SCB', name: 'STANDARD CHARTERED BANK PAKISTAN', category: 'Commercial', badgeBg: '#0F5EA8', badgeText: '#4ADE80' },
  { code: 'FWBL', shortLabel: 'FWBL', name: 'FIRST WOMEN BANK LTD', category: 'Commercial', badgeBg: '#BE185D', badgeText: '#FFFFFF' },

  // Islamic Banks
  { code: 'MEEZAN', shortLabel: 'MEZ', name: 'MEEZAN BANK LTD', category: 'Islamic', badgeBg: '#5B21B6', badgeText: '#FEF08A' },
  { code: 'FAYSAL', shortLabel: 'FBL', name: 'FAYSAL BANK LTD (ISLAMIC)', category: 'Islamic', badgeBg: '#0D5C63', badgeText: '#FFFFFF' },
  { code: 'DUBAIISLAMIC', shortLabel: 'DIB', name: 'DUBAI ISLAMIC BANK PAKISTAN', category: 'Islamic', badgeBg: '#15803D', badgeText: '#FFFFFF' },
  { code: 'BANKISLAMI', shortLabel: 'BIPL', name: 'BANKISLAMI PAKISTAN LTD', category: 'Islamic', badgeBg: '#047857', badgeText: '#FDE68A' },
  { code: 'MCBISLAMIC', shortLabel: 'MIBL', name: 'MCB ISLAMIC BANK LTD', category: 'Islamic', badgeBg: '#065F46', badgeText: '#FFFFFF' },
  { code: 'ALBARAKA', shortLabel: 'ABPL', name: 'AL BARAKA BANK (PAKISTAN) LTD', category: 'Islamic', badgeBg: '#1E40AF', badgeText: '#FFFFFF' },
  { code: 'MIB', shortLabel: 'MIB', name: 'MIB (MUSLIM COMMERCIAL ISLAMIC BANK)', category: 'Islamic', badgeBg: '#0F766E', badgeText: '#FFFFFF' },

  // Microfinance & Digital Wallets / Banks
  { code: 'EASYPAISA', shortLabel: 'EP', name: 'EASYPAISA DIGITAL BANK (TELENOR MFB)', category: 'Microfinance & Digital', badgeBg: '#00A859', badgeText: '#FFFFFF' },
  { code: 'JAZZCASH', shortLabel: 'JC', name: 'JAZZCASH (MOBILINK MICROFINANCE BANK)', category: 'Microfinance & Digital', badgeBg: '#C8102E', badgeText: '#FACC15' },
  { code: 'NAYAPAY', shortLabel: 'NP', name: 'NAYAPAY', category: 'Microfinance & Digital', badgeBg: '#EA580C', badgeText: '#FFFFFF' },
  { code: 'SADAPAY', shortLabel: 'SP', name: 'SADAPAY', category: 'Microfinance & Digital', badgeBg: '#0284C7', badgeText: '#FFFFFF' },
  { code: 'ZINDIGI', shortLabel: 'ZND', name: 'ZINDIGI (JS BANK)', category: 'Microfinance & Digital', badgeBg: '#1D4ED8', badgeText: '#FFFFFF' },
  { code: 'UPAISA', shortLabel: 'UP', name: 'UPAISA / U MICROFINANCE BANK', category: 'Microfinance & Digital', badgeBg: '#D97706', badgeText: '#FFFFFF' },
  { code: 'KHUSHHALI', shortLabel: 'KBL', name: 'KHUSHHALI MICROFINANCE BANK', category: 'Microfinance & Digital', badgeBg: '#15803D', badgeText: '#FFFFFF' },
  { code: 'FINCA', shortLabel: 'FIN', name: 'FINCA MICROFINANCE BANK', category: 'Microfinance & Digital', badgeBg: '#1E3A8A', badgeText: '#FFFFFF' },
  { code: 'HBLMF', shortLabel: 'FMFB', name: 'THE FIRST MICROFINANCE BANK (HBL MFB)', category: 'Microfinance & Digital', badgeBg: '#065F46', badgeText: '#FFFFFF' },
  { code: 'NRSP', shortLabel: 'NRSP', name: 'NRSP MICROFINANCE BANK', category: 'Microfinance & Digital', badgeBg: '#166534', badgeText: '#FFFFFF' },
  { code: 'APNA', shortLabel: 'APNA', name: 'APNA MICROFINANCE BANK', category: 'Microfinance & Digital', badgeBg: '#0369A1', badgeText: '#FFFFFF' },
  { code: 'SINDHMFB', shortLabel: 'SMFB', name: 'SINDH MICROFINANCE BANK', category: 'Microfinance & Digital', badgeBg: '#0E7490', badgeText: '#FFFFFF' },
  { code: 'RAQAMI', shortLabel: 'RQM', name: 'RAQAMI ISLAMIC DIGITAL BANK', category: 'Microfinance & Digital', badgeBg: '#4338CA', badgeText: '#FFFFFF' },
  { code: 'MASHREQ', shortLabel: 'MSQ', name: 'MASHREQ DIGITAL BANK PAKISTAN', category: 'Microfinance & Digital', badgeBg: '#C2410C', badgeText: '#FFFFFF' },

  // Specialized & Foreign Banks
  { code: 'ZTBL', shortLabel: 'ZTBL', name: 'ZARAI TARAQIATI BANK LTD (ZTBL)', category: 'Specialized & Foreign', badgeBg: '#166534', badgeText: '#FEF08A' },
  { code: 'SME', shortLabel: 'SME', name: 'SME BANK LTD', category: 'Specialized & Foreign', badgeBg: '#1E40AF', badgeText: '#FFFFFF' },
  { code: 'IDBP', shortLabel: 'IDBP', name: 'INDUSTRIAL DEVELOPMENT BANK OF PAKISTAN', category: 'Specialized & Foreign', badgeBg: '#334155', badgeText: '#FFFFFF' },
  { code: 'PUNJABPROV', shortLabel: 'PPCB', name: 'PUNJAB PROVINCIAL COOPERATIVE BANK', category: 'Specialized & Foreign', badgeBg: '#15803D', badgeText: '#FFFFFF' },
  { code: 'CITI', shortLabel: 'CITI', name: 'CITIBANK N.A. PAKISTAN', category: 'Specialized & Foreign', badgeBg: '#003B70', badgeText: '#FFFFFF' },
  { code: 'DEUTSCHE', shortLabel: 'DB', name: 'DEUTSCHE BANK AG PAKISTAN', category: 'Specialized & Foreign', badgeBg: '#0018A8', badgeText: '#FFFFFF' },
  { code: 'ICBC', shortLabel: 'ICBC', name: 'INDUSTRIAL & COMMERCIAL BANK OF CHINA (ICBC)', category: 'Specialized & Foreign', badgeBg: '#B91C1C', badgeText: '#FFFFFF' },
  { code: 'BANKOFCHINA', shortLabel: 'BOC', name: 'BANK OF CHINA PAKISTAN', category: 'Specialized & Foreign', badgeBg: '#991B1B', badgeText: '#FFFFFF' },
];

export function findPakistanBank(codeOrName?: string): PakistanBank | undefined {
  if (!codeOrName) return undefined;
  const q = codeOrName.trim().toUpperCase();
  if (!q) return undefined;
  return PAKISTAN_BANKS.find(
    (b) => b.code === q || b.name.toUpperCase() === q || q.startsWith(b.name.toUpperCase())
  );
}
