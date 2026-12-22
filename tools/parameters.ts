// Genera PARAMETERS.md: todos los parámetros numéricos del escenario con su valor y su fuente
// (o REF_TODO). Lee los ficheros fuente para conservar los comentarios.
//
//   npx tsx tools/parameters.ts            → escribe PARAMETERS.md
//   npx tsx tools/parameters.ts --check    → falla si PARAMETERS.md no está al día

import { readFileSync, writeFileSync } from 'node:fs';

const FILES = [
  ['src/scenarios/shared/deterioration.ts', 'Todos los escenarios: deterioro clínico y causas de muerte'],
  ['src/scenarios/shared/bedside.ts', 'Todos los escenarios: herramientas a pie de cama'],
  ['src/scenarios/uci-kpc/index.ts', 'UCI–KPC: escenario y pacientes'],
  ['src/scenarios/uci-kpc/pathogen-kpc.ts', 'UCI–KPC: patógeno (EPC tipo KPC) y laboratorio'],
  ['src/scenarios/uci-kpc/staffing.ts', 'UCI–KPC: plantilla y conducta asistencial'],
  ['src/scenarios/uci-kpc/surveillance.ts', 'UCI–KPC: vigilancia y referencia'],
  ['src/scenarios/uci-kpc/rules.ts', 'UCI–KPC: intervenciones, economía, medidores y puntuación'],
  ['src/scenarios/medicina-sarm/index.ts', 'Medicina–SARM: escenario y pacientes'],
  ['src/scenarios/medicina-sarm/pathogen-mrsa.ts', 'Medicina–SARM: patógeno (SARM) y laboratorio'],
  [
    'src/scenarios/medicina-sarm/lines.ts',
    'Medicina–SARM: vías, flebitis, bacteriemia por S. aureus y sus complicaciones',
  ],
  ['src/scenarios/medicina-sarm/staffing.ts', 'Medicina–SARM: plantilla y conducta asistencial'],
  ['src/scenarios/medicina-sarm/surveillance.ts', 'Medicina–SARM: vigilancia y referencia'],
  ['src/scenarios/medicina-sarm/rules.ts', 'Medicina–SARM: economía, medidores y puntuación'],
  ['src/scenarios/geriatria-cdiff/index.ts', 'Geriatría–C. difficile: escenario y pacientes'],
  ['src/scenarios/geriatria-cdiff/pathogen-cdiff.ts', 'Geriatría–C. difficile: patógeno y laboratorio'],
  ['src/scenarios/geriatria-cdiff/staffing.ts', 'Geriatría–C. difficile: plantilla y conducta asistencial'],
  ['src/scenarios/geriatria-cdiff/surveillance.ts', 'Geriatría–C. difficile: vigilancia y referencia'],
  ['src/scenarios/geriatria-cdiff/rules.ts', 'Geriatría–C. difficile: economía, medidores y puntuación'],
  ['src/scenarios/cirugia-isq/index.ts', 'Cirugía–ISQ: escenario y pacientes'],
  ['src/scenarios/cirugia-isq/pathogen-staph.ts', 'Cirugía–ISQ: patógeno (S. aureus) y laboratorio'],
  ['src/scenarios/cirugia-isq/staffing.ts', 'Cirugía–ISQ: plantilla y conducta asistencial'],
  ['src/scenarios/cirugia-isq/surveillance.ts', 'Cirugía–ISQ: vigilancia y referencia'],
  ['src/scenarios/cirugia-isq/rules.ts', 'Cirugía–ISQ: economía, medidores y puntuación'],
  ['src/scenarios/people.ts', 'Personas: rasgos, fatiga y efecto Hawthorne'],
  ['src/scenarios/organization.ts', 'Organización: laboratorio y notificación obligatoria'],
  [
    'src/scenarios/hospital.ts',
    'Hospital: plantas, traslados, reingresos, material compartido y gripe del personal',
  ],
] as const;

export interface ParamRow {
  path: string;
  value: string;
  kind: 'REF_TODO' | 'calibrado' | 'diseño' | 'fuente' | 'sin anotar';
  note: string;
}

/** Extrae `clave: valor, // comentario` siguiendo el anidamiento de llaves para formar la ruta. */
export function extractParams(source: string): ParamRow[] {
  const rows: ParamRow[] = [];
  const stack: { key: string; design: boolean }[] = [];
  let pendingDesign = false;
  // Comentario `// CALIBRADO: …` o `// PMID …` (puede seguir en varias líneas) que precede al parámetro.
  let above: { kind: 'calibrado' | 'fuente'; text: string[] } | null = null;
  for (const raw of source.split('\n')) {
    const line = raw.trim();
    if (/^\/\/.*diseño de juego/i.test(line)) pendingDesign = true;
    if (/^\/\/\s*CALIBRADO/.test(line)) above = { kind: 'calibrado', text: [] };
    else if (/^\/\/\s*PMID/.test(line) && !above) above = { kind: 'fuente', text: [] };
    if (above && line.startsWith('//')) above.text.push(line.replace(/^\/\/\s*/, ''));
    else if (!line.startsWith('//') && !/^(\w+):\s*[-\d[{]/.test(line)) above = null;
    if (line.startsWith('//') || line === '') continue;
    const open = /^(?:export const (\w+)[^=]*=\s*|(\w+):\s*)?(\{|\[)\s*$/.exec(line);
    if (open) {
      const key = open[1] ?? open[2] ?? '';
      const parentDesign = stack.at(-1)?.design ?? false;
      stack.push({ key, design: parentDesign || pendingDesign });
      pendingDesign = false;
      continue;
    }
    const m = /^(\w+):\s*([^/]+?),?\s*(?:\/\/\s*(.*))?$/.exec(line);
    if (m && !/^['"]/.test(m[2]!) && /[-\d[{]/.test(m[2]![0]!)) {
      const comment = m[3] ?? '';
      const inherited = stack.some((s) => s.design) || pendingDesign;
      const kind: ParamRow['kind'] = above
        ? above.kind
        : /REF_TODO/.test(comment)
          ? 'REF_TODO'
          : /diseño de juego/i.test(comment) || inherited
            ? 'diseño'
            : comment === ''
              ? 'sin anotar'
              : 'fuente';
      const note = (
        above
          ? above.text
              .join(' ')
              .replace(/^CALIBRADO\s*(\(([^)]*)\))?:?\s*/, (_m, _p, tag: string | undefined) =>
                tag ? `${tag}: ` : '',
              )
          : comment
      )
        .replace(/REF_TODO:\s*valor orientativo, verificar\.?\s*/, '')
        .replace(/^horas\.\s*/, 'horas. ')
        .replace(/^\((.*)\)\.?$/, '$1')
        .trim();
      rows.push({
        path: [...stack.map((s) => s.key), m[1]].filter(Boolean).join('.'),
        value: m[2]!.trim().replace(/,$/, ''),
        kind,
        note,
      });
      pendingDesign = false;
      above = null;
    }
    const closes = (line.match(/^[}\]]/g) ?? []).length;
    for (let i = 0; i < closes; i++) stack.pop();
  }
  return rows;
}

export function renderParameters(): string {
  const out: string[] = [
    '# Parámetros de los escenarios',
    '',
    '> Generado con `npx tsx tools/parameters.ts` a partir del código. No editar a mano: cambia el valor',
    '> o el comentario en el fichero fuente y vuelve a generarlo.',
    '',
    'Todo es sintético. **REF_TODO** = valor orientativo pendiente de una referencia verificada;',
    '**diseño** = parámetro de diseño de juego (economía, medidores, puntuación), sin pretensión de',
    'realidad; **fuente** = el comentario indica de dónde sale el valor; **sin anotar** = valor estructural',
    'o de diseño sin comentario propio (revisar si alguno debería llevar REF_TODO); **calibrado** = valor',
    'tomado de una fuente comprobada en PubMed o ajustado para reproducir una cifra publicada (la nota',
    'explica la conversión; ver REFERENCES.md y reports/calibration.md). Pendiente de revisión del autor.',
    '',
  ];
  let total = 0;
  let todo = 0;
  let calibrated = 0;
  for (const [file, title] of FILES) {
    const rows = extractParams(readFileSync(file, 'utf8'));
    total += rows.length;
    todo += rows.filter((r) => r.kind === 'REF_TODO').length;
    calibrated += rows.filter((r) => r.kind === 'calibrado').length;
    out.push(
      `## ${title}`,
      '',
      `Fichero: \`${file}\``,
      '',
      '| Parámetro | Valor | Tipo | Nota |',
      '|---|---|---|---|',
    );
    for (const r of rows)
      out.push(`| \`${r.path}\` | \`${r.value}\` | ${r.kind} | ${r.note.replace(/\|/g, '\\|')} |`);
    out.push('');
  }
  out.splice(
    11,
    0,
    `Resumen: ${total} parámetros, ${calibrated} calibrados con fuente, ${todo} pendientes de referencia (REF_TODO).`,
    '',
  );
  return out.join('\n');
}

if (process.argv[1]?.endsWith('parameters.ts')) {
  const md = renderParameters();
  if (process.argv.includes('--check')) {
    if (readFileSync('PARAMETERS.md', 'utf8') !== md) {
      console.error('PARAMETERS.md no está al día: ejecuta npx tsx tools/parameters.ts');
      process.exit(1);
    }
  } else {
    writeFileSync('PARAMETERS.md', md);
    console.log('PARAMETERS.md escrito.');
  }
}
