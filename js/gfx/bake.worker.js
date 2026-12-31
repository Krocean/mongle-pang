// 메시 굽기를 화면 밖에서: 구워 둔 파일을 못 읽는 폰에서만 쓴다. 친구를 빚는 동안에도 게임은 끊기지 않는다
import { bake } from './bake.js';
import { SHAPES } from './shapes.js';
import { partsOf, loadProps } from './sculpt.js';
onmessage = async (e) => {
  const { n, kind, id, res } = e.data;
  try { let def = SHAPES[id]; if (kind !== 'f') def = (await loadProps())[id]; const m = bake(def, partsOf(kind, id), res); postMessage({ n, m }, Object.values(m).map(a => a.buffer)); }
  catch (err) { postMessage({ n, err: String(err) }); }
};
postMessage({ n: 0 });
