# Subagent 047: Re-review Task 17 fix round 1

Date: 2026-12-06

## User

Re-review a fix round. Findings:
1. (Important) diffBills iterated Object.keys(a) so ExtendedBill history/extras leaked into the Compare fields table as [object Object]. Required: diff only Level 1 fields (toLevel1 or explicit key list); test with a bill carrying history+extras.
2. (Important) Compare.tsx sample fetch/blob outside try → stuck screen/unhandled rejection. Required: wrapped, error state set; test.
3. (Promoted minor) red/green only for money amounts and units_consumed; readings/sanctioned load uncoloured; test.
Implementer report (fix at end): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-report.md
Diff (base 88017fa, head c9770c6): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-88017fa..c9770c6.diff
Read once; read-only; no API calls; no subagents. Output: per finding ADDRESSED / NOT ADDRESSED with file:line; New issues (Critical/Important/Minor); final line Verdict: All addressed | Open findings remain.

- tool `Bash`: cat .superpowers/sdd/2026-12-05-bill-decoder/task-17-report.md && echo "=====DIFF=====" && cat .superpowers/sdd/2026-12-… [truncated 44 chars](Read implementer report and fix-round diff)
  - result: # Task 17 report: Compare two bills - core: packages/core/src/compare/diff.ts (diffBills, diffByType, diffTaxes alias), exported from core index. Test packages/core/test/compare.test.ts (units delta 49, union-of-types, null-for-missing, 2dp rounding). - web: src/screens/Compare.tsx (A image + B upload/samples, tables for fields/charges/taxes, red/green via classify, stacked on mobile, md:grid-cols-2), entry link in BillView. Test apps/web/test/compare.test.tsx. - Only bill B is extracted (extrac… [truncated 11797 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -n "COLORED\|colorAll\|classify(r.delta)\|const sample\|setSt… [truncated 451 chars](Get line numbers for review references)
  - result: 7:import { ErrorBanner } from '../components/ErrorBanner'; 18:const COLORED = new Set(['units_consumed', 'total_charges', 'total_taxes', 'current_bill', 'arrears', 'payable_within_due_date', 'payable_after_due_date']); 20:function DiffTable({ title, rows, testPrefix, colorAll }: { 21: title: string; rows: { key: string; name: string; a: unknown; b: unknown; delta: number | null }[]; testPrefix: string; colorAll?: boolean; 35: <td data-testid={`${testPrefix}-${r.key}`} className={`p-2 text-right … [truncated 2741 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rln "ke0008" packages apps --include=*.ts --include=*.tsx | … [truncated 324 chars](Check whether ke0008 fixture carries history and extras)
  - result: (eval):1: no matches found: --include=*.ts --- (eval):1: no matches found: --include=*.ts README.md:115:The tuning history is in `eval/HISTORY.md`: README.md:116:- Extraction prompt v1 on Gemini 4 Hydrogen scored 100% on Level 1 fields and 99.5% on history. Upscaling small images then brought history to 100%. README.md:121:- **The model reads; code calculates.** One vision call per bill returns the Level 1 fields plus the printed usage and payment history (`ExtendedBill`). Every Level 2 number (… [truncated 1158 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -n "history\|extras\|export const ke0008" packages/core/test/… [truncated 94 chars](Inspect ke0008 fixture for history and extras)
  - result: 3:export const ke0008: ExtendedBill = { 33: "history": [ 48: "extras": { --- 6:import { ke0008 } from './fixture'; 13: async generate() { return { text: JSON.stringify({ ...ke0008, units_consumed: 200 }), model: 'f' }; }, 28: const l: Provider = { name: 'f', model: 'f', async generate() { return { text: JSON.stringify({ ...ke0008, current_reading: 9000, sanctioned_load_kw: 5, current_bill: 4000 }), model: 'f' }; } };
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
