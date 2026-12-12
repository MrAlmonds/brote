import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Segunda línea de defensa (además de ESLint): el motor y los escenarios deben
// poder ejecutarse en Node sin Three.js, sin Preact y sin DOM.

const ROOTS = ['src/engine', 'src/scenarios'];
const FORBIDDEN_IMPORT =
  /from\s+['"](three|three\/[^'"]+|phaser|preact|@preact\/[^'"]+|[^'"]*\/(game|ui|app)(\/[^'"]*)?)['"]/;
const FORBIDDEN_GLOBAL = /\b(window|document|navigator|localStorage|sessionStorage)\s*\.|\bMath\.random\s*\(/;

function walk(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith('.ts') ? [path] : [];
  });
}

const files = ROOTS.flatMap((r) => walk(r));

describe('pureza del motor', () => {
  it('existe el directorio del motor', () => expect(files.length).toBeGreaterThan(0));

  it.each(files.map((f) => [relative('.', f)]))('%s no importa presentación ni usa el DOM', (file) => {
    const src = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(FORBIDDEN_IMPORT);
    expect(src).not.toMatch(FORBIDDEN_GLOBAL);
  });
});
