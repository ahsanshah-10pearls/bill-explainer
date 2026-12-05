import { LineTable } from './ChargesTable';

export const TaxesTable = (p: { rows: { type: string; amount: number }[]; total: number | null }) =>
  <LineTable name="Taxes" {...p} />;
