// Client-side settings. Sheet IDs, access lists and everything sensitive live on the server (api/_lib/config.ts).

/**
 * CFG.COMPANIES of each company's Code.gs — the name the WhatsApp message is signed with.
 * NOTE: the SJAE script currently also says "BRIGHT PAPER". Change both here and in Code.gs if that is wrong.
 */
export const WA_COMPANIES: Record<string, string[]> = {
  bp: ['BRIGHT PAPER'],
  sjae: ['BRIGHT PAPER'],
};

export const DEFAULT_COMPANY = 'bp';
