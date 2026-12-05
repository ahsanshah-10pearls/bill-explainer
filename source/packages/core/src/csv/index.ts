import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import type { Level1 } from '../schema/index.js';

export interface Level1Row { bill_id: string; json: Level1 }
export interface Level2Row { bill_id: string; question_id: string; question: string; answer: string }

function records(text: string): Record<string, string>[] {
  return parse(text.replace(/^﻿/, ''), { columns: true, skip_empty_lines: true, relax_column_count: true });
}

export function parseLevel1Template(text: string): { bill_id: string }[] {
  return records(text).map((r) => ({ bill_id: r.bill_id ?? '' }));
}

export function parseLevel2Template(text: string): { bill_id: string; question_id: string; question: string }[] {
  return records(text).map((r) => ({
    bill_id: r.bill_id ?? '',
    question_id: r.question_id ?? '',
    question: r.question ?? '',
  }));
}

export function level1Csv(rows: Level1Row[]): string {
  return stringify(
    rows.map((r) => ({ bill_id: r.bill_id, json: JSON.stringify(r.json) })),
    { header: true, columns: ['bill_id', 'json'], quoted_string: false },
  );
}

export function level2Csv(rows: Level2Row[]): string {
  return stringify(rows, { header: true, columns: ['bill_id', 'question_id', 'question', 'answer'] });
}
