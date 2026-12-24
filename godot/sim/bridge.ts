import fs from 'node:fs';
import path from 'node:path';
import { createGame, replayGame, scenarios } from '../../src/scenarios';
import { buildAreaMap } from '../../src/scenarios/common-areas';
import { parseMap } from '../../src/engine/map';
import { buildLayout } from '../../src/game/logic/layout';
import { StaffAgent, visitsFromEvents } from '../../src/game/logic/agents';
import { PathCache } from '../../src/game/logic/pathfinding';
import { bedVisual } from '../../src/game/logic/bedState';
import { createTranslator } from '../../src/i18n/t';
import es from '../../src/i18n/es.json';
import ca from '../../src/i18n/ca.json';
import en from '../../src/i18n/en.json';

const languages = { es, ca, en };
const dir = process.argv[2];
const file = (n: string) => path.join(dir, n);
function write(n: string, o: any) {
  fs.writeFileSync(file(n + '.tmp'), JSON.stringify(o));
  fs.renameSync(file(n + '.tmp'), file(n));
}
let game,
  focus,
  seed,
  agents = new Map(),
  lastUnit = '',
  ctx,
  anim = [];
function fresh(id, number, save?) {
  focus = id;
  seed = number;
  game = save ? replayGame(scenarios[id], number, save.log, save.tick) : createGame(scenarios[id], number);
  agents.clear();
  lastUnit = '';
}
function mapOf(id) {
  if (scenarios[id]) return game.units[id].map;
  return parseMap(buildAreaMap(id === 'cafe' ? 0 : -1, Math.max(31, game.map.width)));
}
function render(req) {
  const { lang, op } = req;
  const t = createTranslator(languages[lang], lang);
  if (op === 'new') fresh(req.id, req.seed);
  if (op === 'load') {
    const sv = JSON.parse(fs.readFileSync(file('../turno.json'), 'utf8'));
    fresh(sv.focus, sv.seed, sv);
  }
  const unit = req.unit || focus;
  const common = !scenarios[unit];
  let notice = '';
  let origin = null;
  if (op === 'step' && req.action?.type === 'movePatient' && !common) {
    origin = game.unitView(unit).beds.find((b) => b.patient?.id === req.action.patientId)?.id;
  }
  const mission = game.getView();
  if (op === 'step' && mission.status === 'running') {
    if (req.action) game.dispatchTo(unit, req.action);
    game.step();
    const rejects = game.unitView(common ? focus : unit).events.filter((e) => e.type === 'actionRejected');
    const reason =
      rejects.at(-1)?.reason || (game.log.at(-1)?.tick === mission.tick && game.log.at(-1)?.rejected);
    if (reason) notice = t('ui.reasons.' + reason);
  }
  const v = game.unitView(common ? focus : unit);
  if (op === 'save') write('../turno.json', { focus, seed, tick: v.tick, log: game.log });
  const active = game.getView();
  const id = common ? focus : unit;
  const pathogen = scenarios[id].pathogens[0].id;
  const beds = common ? [] : v.beds.map((b) => ({ ...b, ...bedVisual(b, pathogen) }));
  if (unit !== lastUnit) {
    const layout = buildLayout(mapOf(unit));
    ctx = { layout, paths: new PathCache(layout.walkable) };
    agents.clear();
    lastUnit = unit;
  }
  if (!common && (op === 'step' || !agents.size)) {
    const visits = visitsFromEvents(v.events, v.beds, v.staff);
    const actors = v.staff.map((s, i) => {
      let a = agents.get(s.id);
      const spot = ctx.layout.idleSpots[i % ctx.layout.idleSpots.length] || ctx.layout.entrance;
      if (!a) a = new StaffAgent(s.id, s.role, i, spot, spot);
      a.enqueue(visits.get(s.id) || []);
      return a;
    });
    agents = new Map(actors.map((a) => [a.id, a]));
    anim = actors.map((a, i) => {
      const frames = [];
      for (let j = 0; j <= 64; j++) {
        if (j) a.update(0.125, ctx);
        frames.push([
          a.x + 0.5,
          a.y + 0.5,
          a.pose,
          a.facing === 'down' ? 0 : a.facing === 'up' ? Math.PI : ((a.flip ? -1 : 1) * Math.PI) / 2,
          a.gownAmount,
        ]);
      }
      return { id: a.id, role: a.role, frames };
    });
  }
  const map = mapOf(unit);
  const dialog = active.dialogs.open[0];
  const dialogData = dialog
    ? {
        id: dialog.id,
        title: t('events.' + dialog.eventId + '.title'),
        body: t('events.' + dialog.eventId + '.body', dialog.data),
        options: dialog.options.map((o) => [o, t('events.' + dialog.eventId + '.options.' + o, dialog.data)]),
      }
    : null;
  let transfer = null;
  if (origin && beds.some((b) => b.id === req.action.bedId && b.patient?.id === req.action.patientId)) {
    const at = (id) => ctx.layout.beds.find((b) => b.id === id).side;
    const path = ctx.paths.get(at(origin), at(req.action.bedId));
    if (path?.length > 1) transfer = { path, dest: req.action.bedId, origin };
  }
  const lab = v.lab;
  const switches = {
    setAdmissionsOpen: v.admissionsOpen,
    setAdmissionScreening: lab.screening.onAdmission,
    setWeeklyScreening: lab.screening.weekly,
    setScreeningMethod: lab.screening.method === 'pcr',
    setAudit: v.levers.audit.active,
    setReinforcedCleaning: v.levers.reinforcedCleaning,
    setSoapWater: v.levers.soapWater,
    setCohort: v.levers.cohort,
    setStewardship: v.levers.stewardship.active,
    setFollowUp: v.levers.followUp,
  };
  return {
    transfer,
    bundles: v.levers.bundles,
    thorough: v.orTurnover === 'thorough',
    focus,
    unit,
    tick: active.tick,
    day: active.day + 1,
    hour: active.hour,
    end: active.endTick,
    ending: active.ending,
    notice,
    dialog: dialogData,
    meters: v.meters,
    switches,
    occupied: v.occupied,
    staff: common ? [] : anim,
    beds,
    results: lab.results.slice(-8).reverse(),
    pending: lab.pendingSamples,
    stats: v.stats,
    sir: v.surveillance.sir,
    weeks: v.surveillance.weeks,
    alerts: v.surveillance.alerts?.length || 0,
    tiles: map.tiles,
    rooms: map.rooms,
    layout: ctx.layout.beds,
    pathogen,
  };
}
if (dir === '--build') {
  const catalog = {};
  for (const [lang, d] of Object.entries(languages)) {
    catalog[lang] = { ...d.ui.actionNames, ...d.ui.map.legend, ...d.ui.floors.names };
  }
  fs.writeFileSync('sim/catalog.json', JSON.stringify(catalog));
  for (const id of Object.keys(scenarios)) {
    const a = render({ op: 'new', id, seed: 1234, lang: 'es' });
    console.log(id, a.unit, a.beds.length, a.staff.length, a.layout[0], a.meters);
    if (id === 'uci-kpc') fs.writeFileSync('sim/demo.json', JSON.stringify(a));
    for (let i = 0; i < 50; i++) render({ op: 'step', unit: id, lang: 'es' });
  }
} else {
  let last = Date.now();
  const handle = setInterval(() => {
    if (Date.now() - last > 120000) process.exit(0);
    if (!fs.existsSync(file('in'))) return;
    try {
      const req = JSON.parse(fs.readFileSync(file('in'), 'utf8'));
      fs.unlinkSync(file('in'));
      last = Date.now();
      if (req.op === 'quit') process.exit(0);
      if (req.op !== 'ping') write('out', render(req));
    } catch (err) {
      console.error(err);
      write('out', { error: true });
    }
  }, 20);
}
