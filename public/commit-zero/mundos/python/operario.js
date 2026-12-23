// O Python roda aqui, fora da tela: se o código do jogador travar, só esta parte é reiniciada.
import { ligarMotor } from './motor.js?v=105';
let rodar = null;
const pronto = import('../../vendor/pyodide/pyodide.mjs').then(m => m.loadPyodide({ indexURL: new URL('../../vendor/pyodide/', import.meta.url).href })).then(py => { rodar = ligarMotor(py); postMessage({ pronto: true }); }).catch(e => postMessage({ falhou: String(e) }));
onmessage = async e => { await pronto; if (!rodar) return; try { postMessage({ id: e.data.id, r: rodar(e.data.nivel, e.data.codigo) }); } catch (x) { postMessage({ id: e.data.id, quebrou: String(x) }); } };
