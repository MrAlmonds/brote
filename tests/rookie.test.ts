import { describe, expect, it } from 'vitest';
import es from '../src/i18n/es.json';
import { ROOKIE_STEPS, taskDone } from '../src/ui/rookieSteps';

describe('visita guiada del primer día', () => {
  it('tiene texto para cada paso y enunciado para cada tarea', () => {
    const texts = es.ui.rookie.steps as Record<string, { text: string; task?: string }>;
    for (const s of ROOKIE_STEPS) {
      expect(texts[s.id]?.text, s.id).toBeTruthy();
      expect(Boolean(texts[s.id]?.task), s.id).toBe(Boolean(s.task));
    }
  });

  it('da una tarea por hecha al entrar en la sala pedida o al dar la orden', () => {
    expect(taskDone({ enter: 'bay' }, 'single', [])).toBe(false);
    expect(taskDone({ enter: 'bay' }, 'bay', [])).toBe(true);
    expect(taskDone({ order: ['terminalClean'] }, null, [{ type: 'screenPatient' }])).toBe(false);
    expect(taskDone({ order: ['terminalClean'] }, null, [{ type: 'terminalClean' }])).toBe(true);
  });
});
