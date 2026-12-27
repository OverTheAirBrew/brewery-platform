import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function getTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...getTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      files.push(fullPath);
    }
  }

  return files;
}

describe('API decorator ignore comments', () => {
  it('places Istanbul ignore blocks around decorated exported classes', () => {
    const apiRoot = path.join(process.cwd(), 'src', 'api');
    const violations: string[] = [];

    for (const filePath of getTsFiles(apiRoot)) {
      const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      const relativePath = path.relative(process.cwd(), filePath);

      for (let index = 0; index < lines.length; index++) {
        const line = lines[index].trim();
        if (!line.startsWith('export class ') || line === 'export class ') {
          continue;
        }

        let previous = index - 1;
        while (previous >= 0 && lines[previous].trim() === '') {
          previous--;
        }

        if (previous < 0 || !lines[previous].trim().startsWith('@')) {
          continue;
        }

        let declarationEnd = index;
        while (
          declarationEnd < lines.length &&
          !lines[declarationEnd].trim().endsWith('{')
        ) {
          declarationEnd++;
        }

        const stopLine = lines[declarationEnd + 1]?.trim();
        if (stopLine !== '/* istanbul ignore stop */') {
          violations.push(
            `${relativePath}:${index + 1} missing ignore stop immediately after decorated class declaration`,
          );
        }

        let firstDecorator = previous;
        while (
          firstDecorator >= 0 &&
          lines[firstDecorator].trim().startsWith('@')
        ) {
          firstDecorator--;
        }

        if (
          firstDecorator < 0 ||
          lines[firstDecorator].trim() !== '/* istanbul ignore start */'
        ) {
          violations.push(
            `${relativePath}:${index + 1} missing ignore start immediately before decorator block`,
          );
        }
      }
    }

    expect(violations).toStrictEqual([]);
  });
});
