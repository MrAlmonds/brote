import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale, t } from '../app/i18n';
import { newGame, toMenu } from '../app/launch';
import {
  activeTab,
  getSession,
  pendingActions,
  rookie,
  selectedBed,
  sheetOpen,
  view,
  savedGame,
} from '../app/store';
import { formatNumber } from './format';
import { More } from './Disclosure';
import { StatusBadge } from './Icon';
import { Portrait } from './Portrait';
import { useFocusTrap } from './focusTrap';
import { ROOKIE_TOURS, stepKey, taskDone } from './rookieSteps';

const SYMBOLS = ['unknown', 'negative', 'colonized', 'infected', 'pending'] as const;

/** Visita guiada del primer día, de la mano de Pilar. El reloj está parado: no hay prisa. */
export function RookieTour() {
  const index = rookie.value;
  const v = view.value;
  const steps = index === null ? [] : (ROOKIE_TOURS[getSession().sim.scenario.id] ?? []);
  const step = index === null ? undefined : steps[index];
  const balloon = useRef<HTMLDivElement>(null);
  // Lo que se pide probar queda hecho aunque después se cambie de pantalla.
  const [done, setDone] = useState(-1);
  const [place, setPlace] = useState<Record<string, string> | undefined>(undefined);
  const [ring, setRing] = useState<DOMRect | null>(null);
  useFocusTrap(balloon, index === null ? -1 : `${index}${place ? 'p' : ''}`, false);

  useEffect(() => {
    if (!step || !v) return;
    const clock = getSession().clock;
    if (!clock.paused) clock.togglePause();
    if (step.tab) activeTab.value = step.tab;
    const open = v.beds.find((b) => b.id === selectedBed.value);
    if (step.room) {
      if (open?.roomKind !== step.room || !open.patient)
        selectedBed.value = v.beds.find((b) => b.roomKind === step.room && b.patient)?.id ?? null;
    } else selectedBed.value = null;
    sheetOpen.value = Boolean(step.room || step.tab);
  }, [index]);

  const selected = v?.beds.find((b) => b.id === selectedBed.value)?.roomKind ?? null;
  const room = selected === 'single' || selected === null ? selected : 'bay';
  const now = step?.task ? taskDone(step.task, room, pendingActions.value) : false;
  useEffect(() => {
    if (now && index !== null) setDone(index);
  }, [now, index]);

  useLayoutEffect(() => {
    // Lo señalado puede estar más abajo en la ficha o en el panel: primero se desplaza hasta él.
    const reveal = () => {
      if (step?.target) document.querySelector(step.target)?.scrollIntoView({ block: 'nearest' });
    };
    const measure = () => {
      const r = step?.target ? document.querySelector(step.target)?.getBoundingClientRect() : undefined;
      const box = r && r.width > 0 ? r : null;
      setRing(box);
      // En pantallas anchas el globo se pone a la izquierda de lo señalado; en el móvil, arriba.
      if (window.innerWidth < 768) setPlace({ top: '8px', left: '8px' });
      else if (box && box.left > window.innerWidth / 2)
        setPlace({ right: `${window.innerWidth - box.left + 16}px`, bottom: '84px' });
      else setPlace(undefined);
    };
    reveal();
    measure();
    // La ficha y la hoja del móvil se montan después: se vuelve a desplazar y medir.
    const later = setTimeout(() => {
      reveal();
      measure();
    }, 350);
    // Última medida cuando la hoja ya ha terminado de entrar.
    const settled = setTimeout(measure, 900);
    window.addEventListener('animationend', measure, true);
    window.addEventListener('resize', measure);
    // La ficha se desplaza y la hoja del móvil sube con una transición: el resalte las sigue.
    window.addEventListener('scroll', measure, true);
    window.addEventListener('transitionend', measure, true);
    return () => {
      clearTimeout(later);
      clearTimeout(settled);
      window.removeEventListener('animationend', measure, true);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('transitionend', measure, true);
    };
  }, [index, selectedBed.value]);

  if (index === null || !step || !v) return null;

  const last = index === steps.length - 1;
  // Con una partida guardada no se empieza otra desde aquí: el inicio avisa de que la sustituiría.
  const keepSave = last && savedGame() !== null;
  const pending = Boolean(step.task) && !now && done !== index;
  const scenario = getSession().sim.scenario;
  const lab = scenario.pathogens[0]!.lab.screening;
  const n = (x: number) => formatNumber(locale.value, x);
  const sizes = new Map<string, number>();
  for (const b of v.beds) sizes.set(b.roomId, (sizes.get(b.roomId) ?? 0) + 1);
  const rooms = (n: number) => [...sizes.values()].filter((s) => s === n).length;
  const params = {
    singles: rooms(1),
    doubles: rooms(2),
    wards: rooms(4),
    theatres: v.operatingRooms.length,
    boxes: v.beds.filter((b) => b.roomKind === 'single').length,
    bay: v.beds.filter((b) => b.roomKind !== 'single').length,
    beds: v.beds.length,
    min: n(lab.turnaround.min),
    max: n(lab.turnaround.max),
    pcrMin: n(lab.pcr?.turnaround.min ?? lab.turnaround.min),
    pcrMax: n(lab.pcr?.turnaround.max ?? lab.turnaround.max),
  };

  return (
    <div class="tutorial-layer">
      {ring && (
        <div
          class="tutorial-ring"
          style={{
            top: `${ring.top - 4}px`,
            left: `${ring.left - 4}px`,
            width: `${ring.width + 8}px`,
            height: `${ring.height + 8}px`,
          }}
          aria-hidden="true"
        />
      )}
      <div
        // Un globo por paso: reutilizado, conserva un style vacío que lo manda a la esquina.
        key={place ? 'placed' : 'default'}
        class="tutorial-balloon rookie-balloon"
        role="dialog"
        aria-labelledby="rookie-text"
        style={place}
        ref={balloon}
      >
        <div class="speaker">
          <Portrait id="mentor" size={72} />
          <div>
            <strong>{t('characters.mentor.name')}</strong>
            <p id="rookie-text">{t(`${stepKey(scenario.id, step.id)}.short`, params)}</p>
            <More key={step.id} label={t('ui.info.tellMore')}>
              {t(`${stepKey(scenario.id, step.id)}.text`, params)}
            </More>
          </div>
        </div>
        {step.symbols && (
          <ul class="rookie-symbols">
            {SYMBOLS.map((s) => (
              <li key={s}>
                <StatusBadge kind={s} size={24} />
                <span>{t(`ui.map.legend.${s}`)}</span>
              </li>
            ))}
          </ul>
        )}
        {step.task && (
          <p class={`note rookie-task${pending ? ' note-yellow' : ''}`} role="status">
            {t(pending ? `${stepKey(scenario.id, step.id)}.task` : 'ui.rookie.done')}
          </p>
        )}
        <div class="tutorial-actions">
          <span class="muted small rookie-count">
            {t('ui.tutorial.progress', { step: index + 1, total: steps.length })}
          </span>
          <button type="button" class="btn btn-ghost" onClick={toMenu}>
            {t('ui.rookie.exit')}
          </button>
          {index > 0 && (
            <button type="button" class="btn btn-ghost" onClick={() => (rookie.value = index - 1)}>
              {t('ui.rookie.back')}
            </button>
          )}
          <button
            type="button"
            class={`btn${pending ? '' : ' btn-primary'}`}
            data-autofocus
            onClick={() => {
              if (!last) rookie.value = index + 1;
              else if (keepSave) toMenu();
              else newGame({ scenarioId: scenario.id, tutorial: false });
            }}
          >
            {t(
              last
                ? keepSave
                  ? 'ui.rookie.finish'
                  : 'ui.rookie.start'
                : pending
                  ? 'ui.rookie.skipStep'
                  : 'ui.tutorial.next',
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
