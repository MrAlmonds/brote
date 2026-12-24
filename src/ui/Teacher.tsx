import { useState } from 'preact/hooks';
import { classBoard, decodeChallenge, encodeChallenge, encodeResult } from '../app/challenge';
import { formatNumber } from './format';
import { locale, t } from '../app/i18n';
import { CAMPAIGN_ORDER } from '../scenarios';
import { Fold } from './Disclosure';
import { Icon } from './Icon';

const KNOWN: readonly string[] = CAMPAIGN_ORDER;

function CopyField({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <label class="field">
      <span>{label}</span>
      <input
        type="text"
        readOnly
        value={value}
        onFocus={(e) => (e.currentTarget as HTMLInputElement).select()}
        onClick={() => {
          try {
            void navigator.clipboard?.writeText(value);
            setDone(true);
          } catch {
            setDone(false);
          }
        }}
      />
      <small class="muted" role="status">
        {done ? t('ui.teacher.copied') : t('ui.teacher.clickToCopy')}
      </small>
    </label>
  );
}

/** Menú: pegar el código de reto del docente (fija escenario y semilla) y comparar los resultados de la clase. */
export function TeacherMenu({ onChallenge }: { onChallenge: (scenarioId: string, seed: number) => void }) {
  const [code, setCode] = useState('');
  const [pasted, setPasted] = useState('');
  const loc = locale.value;
  const n = (v: number, d = 0) => formatNumber(loc, Number(v.toFixed(d)));
  const challenge = code.trim() ? decodeChallenge(code, KNOWN) : null;
  const bad = code.trim() !== '' && !challenge;
  const board = pasted.trim() ? classBoard(pasted, KNOWN) : null;
  return (
    <Fold icon="press" label={t('ui.teacher.title')}>
      <div class="teacher">
        <p class="small muted">{t('ui.teacher.intro')}</p>
        <label class="field">
          <span>{t('ui.teacher.codeLabel')}</span>
          <input
            type="text"
            autocomplete="off"
            value={code}
            aria-invalid={bad}
            onInput={(e) => setCode((e.currentTarget as HTMLInputElement).value)}
          />
        </label>
        {bad && (
          <p class="small error" role="alert">
            {t('ui.teacher.invalid')}
          </p>
        )}
        <button
          type="button"
          class="btn"
          disabled={!challenge}
          onClick={() => challenge && onChallenge(challenge.scenarioId, challenge.seed)}
        >
          <Icon name="play" />
          {t('ui.teacher.play')}
        </button>
        <label class="field">
          <span>{t('ui.teacher.boardLabel')}</span>
          <textarea
            rows={4}
            value={pasted}
            onInput={(e) => setPasted((e.currentTarget as HTMLTextAreaElement).value)}
          />
        </label>
        {board && (
          <div class="teacher-board" role="status">
            <p class="small">{t('ui.teacher.count', { count: board.results.length })}</p>
            {board.rejected > 0 && (
              <p class="small error">{t('ui.teacher.rejected', { count: board.rejected })}</p>
            )}
            {board.mean && (
              <table class="small">
                <thead>
                  <tr>
                    <th scope="col">{t('ui.teacher.col.stars')}</th>
                    <th scope="col">{t('ui.teacher.col.score')}</th>
                    <th scope="col">{t('ui.teacher.col.acquired')}</th>
                    <th scope="col">{t('ui.teacher.col.infections')}</th>
                    <th scope="col">{t('ui.teacher.col.deaths')}</th>
                  </tr>
                </thead>
                <tbody>
                  {board.results.map((r, i) => (
                    <tr key={i}>
                      <td>{r.stars}</td>
                      <td>{n(r.score)}</td>
                      <td>{r.acquired}</td>
                      <td>{r.infections}</td>
                      <td>{r.deaths}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={5}>
                      {t('ui.teacher.mean')}
                    </th>
                  </tr>
                  <tr>
                    <td>{n(board.mean.stars, 1)}</td>
                    <td>{n(board.mean.score)}</td>
                    <td>{n(board.mean.acquired, 1)}</td>
                    <td>{n(board.mean.infections, 1)}</td>
                    <td>{n(board.mean.deaths, 1)}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        )}
      </div>
    </Fold>
  );
}

/** Debrief: código de reto (para repetir con la misma partida) y código de resultado (para el docente). */
export function TeacherDebrief(p: {
  scenarioId: string;
  seed: number;
  stars: number;
  score: number;
  acquired: number;
  infections: number;
  deaths: number;
}) {
  return (
    <Fold icon="press" label={t('ui.teacher.title')}>
      <div class="db-teacher">
        <CopyField
          label={t('ui.teacher.challengeCode')}
          value={encodeChallenge({ scenarioId: p.scenarioId, seed: p.seed })}
        />
        <CopyField label={t('ui.teacher.resultCode')} value={encodeResult(p)} />
      </div>
    </Fold>
  );
}
