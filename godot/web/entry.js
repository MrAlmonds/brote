import fs from 'node:fs';
import '../sim/bridge.ts';
window.broteSend = (json) => fs.writeFileSync('s/in', json);
window.broteTake = () => {
  if (!fs.existsSync('s/out')) return '';
  const out = fs.readFileSync('s/out');
  fs.unlinkSync('s/out');
  return out;
};
