import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scenarios } from '../src/scenarios';
import { CARD_IDS } from '../src/ui/debriefData';
import { cardsFor, STUDIES, studiesFor, studyUrl, type StudyId } from '../src/ui/evidence';

const ids = Object.keys(STUDIES) as StudyId[];
const references = readFileSync('REFERENCES.md', 'utf8');
const listed = new Set([...references.matchAll(/^\| \[(\d{7,8})\]/gm)].map((m) => m[1]!));

/** Todos los archivos de código y datos de una carpeta. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx|json)$/.test(name) ? [path] : [];
  });
}

describe('estudios de las tarjetas del informe final', () => {
  it('cada medida visible lleva al menos un estudio en su escenario', () => {
    for (const s of Object.values(scenarios))
      for (const card of cardsFor(s))
        expect(studiesFor(card, s.pathogens[0]!.id).length, `${s.id}: ${card}`).toBeGreaterThan(0);
  });

  it('las vías y la bacteriemia solo salen donde existen', () => {
    for (const s of Object.values(scenarios)) {
      const cards = cardsFor(s);
      expect(cards.includes('lines'), s.id).toBe(s.lines !== undefined);
      expect(cards.includes('bacteremia'), s.id).toBe(s.lines !== undefined);
    }
  });

  it('todos los estudios se usan en alguna misión y ninguno sale dos veces en la misma tarjeta', () => {
    const used = new Set<StudyId>();
    for (const s of Object.values(scenarios))
      for (const card of CARD_IDS) {
        const list = studiesFor(card, s.pathogens[0]!.id);
        expect(new Set(list).size, `${s.id}: ${card}`).toBe(list.length);
        if (cardsFor(s).includes(card)) for (const id of list) used.add(id);
      }
    expect(ids.filter((id) => !used.has(id))).toEqual([]);
  });

  it('en cada misión se cuentan también estudios que no salieron como se esperaba', () => {
    for (const s of Object.values(scenarios)) {
      const verdicts = cardsFor(s).flatMap((c) =>
        studiesFor(c, s.pathogens[0]!.id).map((id) => STUDIES[id].verdict),
      );
      expect(
        verdicts.some((v) => v !== 'supports'),
        s.id,
      ).toBe(true);
    }
  });

  it('cada estudio tiene su texto en los tres idiomas, sin sobrantes', () => {
    for (const lang of ['ca', 'es', 'en']) {
      const dict = JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8')) as {
        ui: { debrief: { study: Record<string, string> } };
      };
      expect(Object.keys(dict.ui.debrief.study).sort(), lang).toEqual([...ids].sort());
    }
  });

  it('el enlace lleva al DOI o, si no lo hay, a la ficha de PubMed', () => {
    for (const id of ids)
      expect(studyUrl(id)).toMatch(
        /^https:\/\/(doi\.org\/10\.\d{4,}\/\S+|pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/)$/,
      );
  });
});

describe('REFERENCES.md', () => {
  it('recoge todos los PMID citados en el código', () => {
    const missing = new Set<string>();
    for (const path of [...sources('src'), ...sources('tools')]) {
      const text = readFileSync(path, 'utf8');
      // «PMID 123, 456 y 789» y los de las tarjetas (`pmid: '123'`).
      for (const m of text.matchAll(/PMID:?\s+((?:\d{7,8}(?:\s*(?:,|y|\/)\s*)?)+)|pmid: '(\d{7,8})'/g))
        for (const pmid of (m[1] ?? m[2]!).match(/\d{7,8}/g)!)
          if (!listed.has(pmid)) missing.add(`${pmid} (${path})`);
    }
    expect([...missing]).toEqual([]);
  });

  it('no repite ninguna referencia', () => {
    const all = [...references.matchAll(/^\| \[(\d{7,8})\]/gm)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(100);
    expect(new Set(all).size).toBe(all.length);
  });
});
