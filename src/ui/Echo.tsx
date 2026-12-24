import { useState } from 'preact/hooks';
import { Icon } from './Icon';
import { locale, t } from '../app/i18n';
import { beginEcho, echo, resetEcho } from '../app/echo';
import { newGame, replayEcho } from '../app/launch';
import {
  savedGame,
  snapshot,
  view,
  rookie,
  tutorial,
  pendingActions,
  saveGame,
  getSession,
  pauseMenu,
} from '../app/store';
export function Daily({ id }: { id: string }) {
  const today = new Date();
  const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  const date = today.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' });
  return (
    <button
      class="daily"
      onClick={() => {
        if (savedGame() && !window.confirm(t('echo.replace'))) return;
        newGame({ scenarioId: id, seed, tutorial: false });
        beginEcho(snapshot(), view.value!);
        saveGame();
      }}
    >
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5">
        <circle cx="24" cy="24" r="20" opacity=".3" />
        <path
          d="M7 16A18 18 0 1 1 8 33M6 7v11h11M24 12v13l8 5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span>
        <small>{t('echo.date', { date })}</small>
        <strong>{t('echo.daily')}</strong>
        {t('echo.intro')}
      </span>
      <Icon name="next" size={20} />
    </button>
  );
}
export function Badge() {
  const e = echo.value;
  if (!e) return null;
  const rows = e.b.length ? e.b : e.a;
  return (
    <span class="echo-badge" title={t('echo.open')}>
      {t('echo.badge', {
        branch: t(e.b.length ? 'echo.branchB' : 'echo.branchA'),
        elapsed: rows.length - 1,
        limit: e.limit,
      })}
    </span>
  );
}
/** ¿Se puede empezar o seguir una comparación en esta partida? */
export function echoReady(): boolean {
  const v = view.value;
  if (!v || rookie.value !== null || tutorial.value.active || v.ending) return false;
  return echo.value !== null || v.endTick - v.tick > 1;
}
export function Echo() {
  const metrics = [
    t('echo.positive'),
    t('echo.samples'),
    t('echo.deaths'),
    t('echo.diverted'),
    t('echo.budget'),
    t('echo.morale'),
    t('echo.trust'),
  ];
  const [cursor, seek] = useState<number | null>(null),
    [metric, choose] = useState(4),
    [confirm, ask] = useState(false),
    [error, fail] = useState(false);
  const e = echo.value,
    v = view.value!;
  if (rookie.value !== null || tutorial.value.active || v.ending) return null;
  function run() {
    pauseMenu.value = false;
    const c = getSession().clock;
    if (c.paused) c.togglePause();
  }
  if (!e)
    return v.endTick - v.tick > 1 ? (
      <section class="echo">
        <small>{t('echo.limit', { hours: Math.min(24, v.endTick - v.tick - 1) })}</small>
        <h3>{t('echo.title')}</h3>
        <p>{pendingActions.value.length ? t('echo.wait') : t('echo.help')}</p>
        <button
          class="btn"
          disabled={!!pendingActions.value.length}
          onClick={() => {
            beginEcho(snapshot(), v);
            saveGame();
            run();
          }}
        >
          {t('echo.begin')}
        </button>
      </section>
    ) : null;
  const b = e.b.length > 0,
    rows = b ? e.b : e.a,
    done = rows.length > e.limit;
  const i = Math.min(cursor ?? rows.length - 1, rows.length - 1);
  const values = [...e.a, ...e.b].map((r) => r[metric]!);
  const min = Math.min(...values),
    max = Math.max(...values);
  const line = (arr: number[][]) =>
    arr
      .map((r, j) =>
        [8 + (304 * j) / e.limit, max === min ? 42 : 77 - (68 * (r[metric]! - min)) / (max - min)].join(','),
      )
      .join(' ');
  return (
    <section class="echo">
      <small>
        {t('echo.progress', {
          day: t('echo.day'),
          number: 1 + Math.floor(e.base.tick / 24),
          branch: t(b ? 'echo.branchB' : 'echo.branchA'),
          hour: i,
          limit: e.limit,
        })}
      </small>
      <h3>{t('echo.title')}</h3>
      <div class="elines">
        <span>{metrics[metric]}</span>
        <b>{t('echo.reading', { branch: t('echo.branchA'), value: e.a[i]![metric]! })}</b>
        <b>{b ? t('echo.reading', { branch: t('echo.branchB'), value: e.b[i]![metric]! }) : '—'}</b>
      </div>
      <svg viewBox="0 0 320 88" width="100%" aria-hidden="true">
        {[10, 43, 76].map((y) => (
          <path d={'M8 ' + y + 'h304'} stroke="#ffffff30" stroke-dasharray="3 4" />
        ))}
        <polyline points={line(e.a)} stroke="#67f1db" fill="none" stroke-width="4" stroke-linejoin="round" />
        <polyline points={line(e.b)} stroke="#ffc37b" fill="none" stroke-width="3" stroke-dasharray="6 3" />
        <line
          x1={8 + (304 * i) / e.limit}
          x2={8 + (304 * i) / e.limit}
          y1="0"
          y2="87"
          stroke="white"
          opacity=".8"
        />
      </svg>
      <input
        type="range"
        min="0"
        max={rows.length - 1}
        aria-label={t('echo.hour')}
        value={i}
        style="width:100%;accent-color:#7df6da"
        onInput={(ev) => seek(Number(ev.currentTarget.value))}
      />
      {metrics.map((name, k) => (
        <button class="elines" aria-pressed={metric === k} onClick={() => choose(k)}>
          <span>{name}</span>
          <b>{e.a[i]![k]}</b>
          <b>{b ? e.b[i]![k] : '—'}</b>
        </button>
      ))}
      <p>{t('echo.caution')}</p>
      {done &&
        !b &&
        (confirm ? (
          <>
            <p>{t('echo.warn')}</p>
            <button
              class="btn btn-primary"
              onClick={() => {
                if (!replayEcho()) fail(true);
              }}
            >
              {t('echo.confirm')}
            </button>{' '}
            <button class="btn" onClick={() => ask(false)}>
              {t('echo.cancel')}
            </button>
          </>
        ) : (
          <button data-autofocus class="btn btn-primary" onClick={() => ask(true)}>
            {t('echo.rewind')}
          </button>
        ))}
      {error && <p role="alert">{t('echo.error')}</p>}
      {!done && (
        <button class="btn" onClick={run}>
          {t('echo.resume')}
        </button>
      )}
      <button
        data-autofocus={done && b ? true : undefined}
        class="echo-end"
        onClick={() => {
          resetEcho();
          ask(false);
          run();
        }}
      >
        {t(done ? 'echo.stay' : 'echo.finish')}
      </button>
    </section>
  );
}
