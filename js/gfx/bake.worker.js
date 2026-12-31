// 메시 굽기를 화면 밖에서: 친구를 빚는 동안에도 게임은 끊기지 않는다
import { bake } from './bake.js';
import { SHAPES } from './shapes.js';
let items = null;
onmessage = async (e) => {
  const { n, kind, id, res } = e.data;
  try { let def = kind === 'f' ? SHAPES[id] : null; if (!def) { items = items || (await import('./props.js')).PROPS; def = items[id]; } const m = bake(def, res); postMessage({ n, m }, Object.values(m).map(a => a.buffer)); }
  catch (err) { postMessage({ n, err: String(err) }); }
};
postMessage({ n: 0 });
