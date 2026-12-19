import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../app/i18n';
import { markTutorialSeen } from '../app/launch';
import { activeTab, briefing, getSession, selectedBed, sheetOpen, tutorial, view } from '../app/store';
import { More } from './Disclosure';
import { Portrait } from './Portrait';
import { useFocusTrap } from './focusTrap';
import { stepDue, TUTORIAL_STEPS } from './tutorialSteps';

/** Ancho máximo del globo (igual que en styles.css). */
const BALLOON_W = 384;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** En pantallas táctiles no hay barra espaciadora: el paso del reloj habla del botón. */
function stepText(id: string): string {
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return touch && (id === 'clock' || id === 'floors') ? `${id}Touch` : id;
}

/** Globos del tutorial de los días 1–3. Pausan el juego mientras se leen y se pueden saltar. */

export function Tutorial() {
  const tut = tutorial.value;
  const v = view.value;
  const [box, setBox] = useState<Box | null>(null);
  const resume = useRef(false);
  const step = TUTORIAL_STEPS[tut.step];
  const balloon = useRef<HTMLDivElement>(null);
  // El globo no es modal: enfoca «Entendido» pero deja tabular hacia la interfaz que señala.
  useFocusTrap(balloon, tut.active && tut.showing ? tut.step : -1, false);
  const dialogOpen = (v?.dialogs.open.length ?? 0) > 0;

  // Mostrar el paso cuando llega su hora: pausa el juego y abre la pestaña que hace falta.
  useEffect(() => {
    if (!tut.active || tut.showing || !v || !step || briefing.value) return;
    if (!stepDue(tut.step, v.tick, dialogOpen)) return;
    const clock = getSession().clock;
    resume.current = !clock.paused;
    if (!clock.paused) clock.togglePause();
    if (step.tab) {
      selectedBed.value = null;
      activeTab.value = step.tab;
      sheetOpen.value = true;
    }
    if (step.closeSheet) sheetOpen.value = false;
    tutorial.value = { ...tut, showing: true };
  }, [tut.active, tut.showing, tut.step, v?.tick, dialogOpen, briefing.value]);

  // Medir el elemento señalado.
  useLayoutEffect(() => {
    if (!tut.showing || !step?.target) {
      setBox(null);
      return;
    }
    const target = step.target;
    const el = document.querySelector(target);
    const measure = () => {
      // Se busca de nuevo: al abrirse la hoja del móvil el panel puede montarse después del primer intento.
      const r = document.querySelector(target)?.getBoundingClientRect();
      setBox(r && r.width > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
    };
    measure();
    // La hoja inferior y el giro del móvil mueven el elemento: se vuelve a medir.
    el?.addEventListener('transitionend', measure);
    window.addEventListener('resize', measure);
    const later = setTimeout(measure, 350);
    return () => {
      clearTimeout(later);
      el?.removeEventListener('transitionend', measure);
      window.removeEventListener('resize', measure);
    };
  }, [tut.showing, tut.step]);

  if (!tut.active || !tut.showing || !step) return null;

  const finish = () => {
    markTutorialSeen();
    tutorial.value = { active: false, step: 0, showing: false };
    const clock = getSession().clock;
    if (clock.paused) clock.togglePause();
  };
  const next = () => {
    if (tut.step + 1 >= TUTORIAL_STEPS.length) return finish();
    tutorial.value = { active: true, step: tut.step + 1, showing: false };
    const clock = getSession().clock;
    if (resume.current && clock.paused) clock.togglePause();
  };

  // Globo debajo del elemento si cabe; si no, encima. Sin elemento, la hoja de estilos lo deja abajo.
  // En el móvil apaisado, si lo señalado está en el panel de la derecha, el globo va a su izquierda.
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const below = box ? box.top + box.height + 14 : 0;
  const beside = box !== null && vw > vh && vh <= 520 && box.left > vw / 2 && box.left > 260;
  const style = box
    ? beside
      ? { top: `${Math.max(8, Math.min(box.top, vh - 230))}px`, right: `${vw - box.left + 12}px` }
      : below + 220 < vh
        ? {
            top: `${below}px`,
            left: `${Math.max(8, Math.min(box.left, window.innerWidth - BALLOON_W - 8))}px`,
          }
        : {
            bottom: `${Math.min(vh - 250, vh - box.top + 14)}px`,
            left: `${Math.max(8, Math.min(box.left, window.innerWidth - BALLOON_W - 8))}px`,
          }
    : undefined;

  return (
    <div class="tutorial-layer">
      {box && (
        <div
          class="tutorial-ring"
          style={{
            top: `${box.top - 4}px`,
            left: `${box.left - 4}px`,
            width: `${box.width + 8}px`,
            height: `${box.height + 8}px`,
          }}
          aria-hidden="true"
        />
      )}
      <div class="tutorial-balloon" role="dialog" aria-labelledby="tut-text" style={style} ref={balloon}>
        <div class="speaker">
          <Portrait id="mentor" size={72} />
          <div>
            <strong>{t('characters.mentor.name')}</strong>
            <p id="tut-text">{t(`ui.tutorial.short.${step.id}`)}</p>
            <More key={step.id} label={t('ui.info.tellMore')}>
              {t(`ui.tutorial.steps.${stepText(step.id)}`)}
            </More>
          </div>
        </div>
        <div class="tutorial-actions">
          <span
            class="tutorial-dots"
            role="img"
            aria-label={t('ui.tutorial.progress', { step: tut.step + 1, total: TUTORIAL_STEPS.length })}
          >
            {TUTORIAL_STEPS.map((s, i) => (
              <span key={s.id} class={i <= tut.step ? 'on' : ''} />
            ))}
          </span>
          <button type="button" class="btn btn-ghost" onClick={finish}>
            {t('ui.tutorial.skip')}
          </button>
          <button type="button" class="btn btn-primary" onClick={next} data-autofocus>
            {t('ui.tutorial.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
