export type ProviderCode = 'KE' | 'LESCO' | 'IESCO';

export function providerFromBillId(id: string): ProviderCode {
  const p = id.toUpperCase();
  if (p.startsWith('KESC') || p.startsWith('KE_')) return 'KE';
  if (p.startsWith('LESCO')) return 'LESCO';
  if (p.startsWith('IESCO')) return 'IESCO';
  throw new Error(`Unknown bill id prefix: ${id}`);
}
