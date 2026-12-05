import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { level1Csv, level2Csv, parseLevel1Template, parseLevel2Template } from '@bill/core';

type L1 = Parameters<typeof level1Csv>[0];
type L2 = Parameters<typeof level2Csv>[0];

export async function readLevel1Template(path: string) {
  return parseLevel1Template(await readFile(path, 'utf8'));
}

export async function readLevel2Template(path: string) {
  return parseLevel2Template(await readFile(path, 'utf8'));
}

export async function writeLevel1(path: string, rows: L1): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, level1Csv(rows), 'utf8');
}

export async function writeLevel2(path: string, rows: L2): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, level2Csv(rows), 'utf8');
}
