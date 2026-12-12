import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../app/i18n';
import { markTutorialSeen } from '../app/launch';
import { activeTab, getSession, selectedBed, sheetOpen, tutorial, view } from '../app/store';
import { Portrait } from './Portrait';
import { useFocusTrap } from './focusTrap';
import { stepDue, TUTORIAL_STEPS } from './tutorialSteps';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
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
    if (!tut.active || tut.showing || !v || !step) return;
    if (!stepDue(tut.step, v.tick, dialogOpen)) return;
    const clock = getSession().clock;
    resume.current = !clock.paused;
    if (!clock.paused) clock.togglePause();
    if (step.tab) {
      selectedBed.value = null;
      activeTab.value = step.tab;
      sheetOpen.value = true;
    }
    tutorial.value = { ...tut, showing: true };
  }, [tut.active, tut.showing, tut.step, v?.tick, dialogOpen]);

  // Medir el elemento señalado.
  useLayoutEffect(() => {
    if (!tut.showing || !step?.target) {
      setBox(null);
      return;
    }
    const el = document.querySelector(step.target);
    const r = el?.getBoundingClientRect();
    setBox(r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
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

  // Globo debajo del elemento si cabe; si no, encima. Sin elemento: centrado.
  const vh = window.innerHeight;
  const below = box ? box.top + box.height + 12 : 0;
  const style = box
    ? below + 220 < vh
      ? { top: `${below}px`, left: `${Math.max(8, Math.min(box.left, window.innerWidth - 360))}px` }
      : {
          bottom: `${vh - box.top + 12}px`,
          left: `${Math.max(8, Math.min(box.left, window.innerWidth - 360))}px`,
        }
    : { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };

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
          <Portrait id="mentor" size={48} />
          <div>
            <strong>{t('characters.mentor.name')}</strong>
            <p id="tut-text">{t(`ui.tutorial.steps.${step.id}`)}</p>
          </div>
        </div>
        <div class="tutorial-actions">
          <span class="muted small">
            {t('ui.tutorial.progress', { step: tut.step + 1, total: TUTORIAL_STEPS.length })}
          </span>
          <button type="button" class="btn linklike-btn" onClick={finish}>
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
