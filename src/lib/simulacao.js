// Simulador de sensores de energia.
// Gera leituras plausíveis e determinísticas: o mesmo imóvel no mesmo horário
// sempre produz o mesmo valor, então o modo demonstração e o script de seed
// do Firestore mostram a mesma história.

const PASSO_MIN = 15;
const PASSO_MS = PASSO_MIN * 60_000;

/** Gerador pseudoaleatório pequeno e rápido (mulberry32). */
function mulberry32(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash FNV-1a de uma string. */
function hash(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Número em [0, 1) fixo para cada chave. */
const sorteio = (chave) => mulberry32(hash(chave))();

// Fração do pico de consumo esperada em cada hora do dia: picos no banho da manhã
// e no fim da tarde, quando chuveiro elétrico, fogão e TV se somam.
const CURVA_DIARIA = [
  0.1, 0.08, 0.07, 0.07, 0.08, 0.18, 0.55, 0.7, 0.4, 0.28, 0.26, 0.32,
  0.45, 0.38, 0.3, 0.3, 0.34, 0.48, 0.8, 0.95, 0.85, 0.62, 0.4, 0.2,
];

const cachePerfis = new Map();

function perfilDoImovel(imovelId) {
  if (!cachePerfis.has(imovelId)) {
    const r = mulberry32(hash(`perfil:${imovelId}`));
    cachePerfis.set(imovelId, {
      baseW: 45 + r() * 120, // geladeira, roteador, standby
      picoW: 200 + r() * 650, // o que a casa soma no horário de pico
      chanceBanho: 0.03 + r() * 0.035,
      baseVazioW: 20 + r() * 25,
    });
  }
  return cachePerfis.get(imovelId);
}

function curvaEm(data) {
  const h = data.getHours() + data.getMinutes() / 60;
  const i = Math.floor(h);
  const frac = h - i;
  const v = CURVA_DIARIA[i] * (1 - frac) + CURVA_DIARIA[(i + 1) % 24] * frac;
  const fimDeSemana = data.getDay() === 0 || data.getDay() === 6;
  const diurno = h >= 9 && h < 18;
  return fimDeSemana && diurno ? v * 1.35 : v;
}

/** Potência instantânea simulada (W) de um imóvel num instante. */
export function potenciaEm(imovelId, data, { ocupado = true } = {}) {
  const perfil = perfilDoImovel(imovelId);
  const slot = Math.floor(data.getTime() / PASSO_MS);
  const ruido = sorteio(`${imovelId}:${slot}`);

  if (!ocupado) {
    return Math.round(perfil.baseVazioW * (0.85 + ruido * 0.3));
  }

  let w = perfil.baseW + perfil.picoW * curvaEm(data) * (0.7 + ruido * 0.6);

  // Chuveiro elétrico ligado: picos curtos e altos nos horários de banho.
  const h = data.getHours();
  const horarioDeBanho = (h >= 6 && h < 9) || (h >= 18 && h < 23);
  if (horarioDeBanho && sorteio(`banho:${imovelId}:${slot}`) < perfil.chanceBanho) {
    w += 4400 * (0.85 + sorteio(`banhoW:${imovelId}:${slot}`) * 0.3);
  }
  return Math.round(w);
}

function tensaoEm(imovelId, data) {
  const slot = Math.floor(data.getTime() / PASSO_MS);
  return Math.round((216 + sorteio(`v:${imovelId}:${slot}`) * 8) * 10) / 10;
}

export function idSensorDe(imovelId) {
  return `sensor-${imovelId.replace(/\D/g, "")}`;
}

/** Leituras a cada `passoMin` minutos entre `inicio` e `fim` (inclusive). */
export function gerarLeituras(imovelId, { inicio, fim, passoMin = PASSO_MIN, ocupado = true }) {
  const passo = passoMin * 60_000;
  const primeiro = Math.ceil(inicio.getTime() / passo) * passo;
  const idSensor = idSensorDe(imovelId);
  const leituras = [];
  for (let t = primeiro; t <= fim.getTime(); t += passo) {
    const data = new Date(t);
    const potenciaW = potenciaEm(imovelId, data, { ocupado });
    const tensaoV = tensaoEm(imovelId, data);
    leituras.push({
      data,
      potenciaW,
      tensaoV,
      correnteA: Math.round((potenciaW / tensaoV) * 100) / 100,
      idSensor,
    });
  }
  return leituras;
}
