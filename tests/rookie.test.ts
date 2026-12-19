import { describe, expect, it } from 'vitest';
import es from '../src/i18n/es.json';
import { CAMPAIGN_ORDER } from '../src/scenarios';
import { ROOKIE_TOURS, stepKey, taskDone } from '../src/ui/rookieSteps';

describe('visita guiada del primer día', () => {
  it('tiene texto para cada paso de cada planta y enunciado para cada tarea', () => {
    for (const [scenario, steps] of Object.entries(ROOKIE_TOURS))
      for (const s of steps) {
        const node = stepKey(scenario, s.id)
          .split('.')
          .reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], es);
        const text = node as { text?: string; short?: string; task?: string } | undefined;
        expect(text?.text, `${scenario}.${s.id}`).toBeTruthy();
        expect(text?.short, `${scenario}.${s.id}`).toBeTruthy();
        // Lo que se ve de entrada cabe de un vistazo; el resto se despliega.
        expect(text!.short!.length, `${scenario}.${s.id}`).toBeLessThanOrEqual(90);
        expect(Boolean(text?.task), `${scenario}.${s.id}`).toBe(Boolean(s.task));
      }
    expect(Object.keys(ROOKIE_TOURS)).toEqual(CAMPAIGN_ORDER);
  });

  it('da una tarea por hecha al entrar en la sala pedida o al dar la orden', () => {
    expect(taskDone({ enter: 'bay' }, 'single', [])).toBe(false);
    expect(taskDone({ enter: 'bay' }, 'bay', [])).toBe(true);
    expect(taskDone({ order: ['terminalClean'] }, null, [{ type: 'screenPatient' }])).toBe(false);
    expect(taskDone({ order: ['terminalClean'] }, null, [{ type: 'terminalClean' }])).toBe(true);
  });
});
