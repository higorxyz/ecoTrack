// Cálculos sobre leituras de sensores de energia.
// Uma leitura normalizada é { data: Date, potenciaW, tensaoV, correnteA, idSensor }.
// Potência (W) é o que o sensor mede num instante; consumo é energia (kWh),
// obtida integrando a potência ao longo do tempo.

/** Tarifa residencial média estimada, com impostos (R$/kWh). Usada só para estimativas. */
export const TARIFA_KWH = 0.85;

/** Lacunas maiores que isso entre duas leituras não entram no cálculo de energia. */
const MAX_INTERVALO_H = 3;

const HORA_MS = 3_600_000;

export function paraData(valor) {
  if (valor == null) return null;
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  if (typeof valor.toDate === "function") return valor.toDate();
  if (typeof valor === "object" && typeof valor.seconds === "number") {
    return new Date(valor.seconds * 1000 + Math.floor((valor.nanoseconds ?? 0) / 1e6));
  }
  if (typeof valor === "string" || typeof valor === "number") {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function numero(valor) {
  if (valor == null || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

/** Aceita leituras antigas (campo `dataLetura`, números como texto) e novas. */
export function normalizarLeitura(bruta) {
  const data = paraData(bruta.dataLeitura ?? bruta.dataLetura);
  const potenciaW = numero(bruta.potenciaW);
  if (!data || potenciaW == null) return null;
  return {
    data,
    potenciaW,
    tensaoV: numero(bruta.tensaoV),
    correnteA: numero(bruta.correnteA),
    idSensor: bruta.idSensor ?? null,
  };
}

export function normalizarLeituras(lista) {
  return lista
    .map(normalizarLeitura)
    .filter(Boolean)
    .sort((a, b) => a.data - b.data);
}

/** Percorre os trechos entre leituras consecutivas válidas. */
function* trechos(leituras) {
  for (let i = 1; i < leituras.length; i++) {
    const a = leituras[i - 1];
    const b = leituras[i];
    const t0 = a.data.getTime();
    const t1 = b.data.getTime();
    const horas = (t1 - t0) / HORA_MS;
    if (horas <= 0 || horas > MAX_INTERVALO_H) continue;
    yield { a, b, t0, t1 };
  }
}

/** Energia em kWh entre `inicio` e `fim`, pela regra do trapézio. */
export function energiaKWh(leituras, inicio, fim) {
  const ini = inicio.getTime();
  const end = fim.getTime();
  let wh = 0;
  for (const { a, b, t0, t1 } of trechos(leituras)) {
    const s = Math.max(t0, ini);
    const e = Math.min(t1, end);
    if (e <= s) continue;
    const p = (t) => a.potenciaW + (b.potenciaW - a.potenciaW) * ((t - t0) / (t1 - t0));
    wh += ((p(s) + p(e)) / 2) * ((e - s) / HORA_MS);
  }
  return wh / 1000;
}

/**
 * Soma a energia de cada trecho no grupo indicado por `chave(dataDoMeioDoTrecho)`.
 * Mais rápido que chamar energiaKWh para cada grupo; a diferença nas bordas é desprezível
 * com leituras a cada 15–60 minutos.
 */
function agruparEnergia(leituras, inicio, fim, chave) {
  const ini = inicio.getTime();
  const end = fim.getTime();
  const grupos = new Map();
  for (const { a, b, t0, t1 } of trechos(leituras)) {
    const meio = (t0 + t1) / 2;
    if (meio < ini || meio >= end) continue;
    const k = chave(new Date(meio));
    const kwh = (((a.potenciaW + b.potenciaW) / 2) * ((t1 - t0) / HORA_MS)) / 1000;
    grupos.set(k, (grupos.get(k) ?? 0) + kwh);
  }
  return grupos;
}

export function inicioDoDia(data) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

export function somarDias(data, dias) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias, data.getHours(), data.getMinutes());
}

const chaveDia = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Energia por dia nos últimos `dias` dias (incluindo hoje), do mais antigo ao mais recente. */
export function consumoPorDia(leituras, agora, dias) {
  const hoje = inicioDoDia(agora);
  const primeiro = somarDias(hoje, -(dias - 1));
  const grupos = agruparEnergia(leituras, primeiro, agora, chaveDia);
  return Array.from({ length: dias }, (_, i) => {
    const dia = somarDias(primeiro, i);
    return { dia, kWh: grupos.get(chaveDia(dia)) ?? 0 };
  });
}

export const PERIODOS = [
  { id: "madrugada", nome: "Madrugada", faixa: "0h–6h" },
  { id: "manha", nome: "Manhã", faixa: "6h–12h" },
  { id: "tarde", nome: "Tarde", faixa: "12h–18h" },
  { id: "noite", nome: "Noite", faixa: "18h–24h" },
];

export function periodoDaHora(hora) {
  return PERIODOS[Math.floor(hora / 6)].id;
}

export function consumoPorPeriodo(leituras, inicio, fim) {
  const grupos = agruparEnergia(leituras, inicio, fim, (d) => periodoDaHora(d.getHours()));
  return Object.fromEntries(PERIODOS.map((p) => [p.id, grupos.get(p.id) ?? 0]));
}

export function custoEstimado(kWh, tarifa = TARIFA_KWH) {
  return kWh * tarifa;
}

/** Diferença percentual de `valor` em relação a `referencia` (ex.: -10 = 10% abaixo). */
export function variacaoPercentual(valor, referencia) {
  if (!referencia) return null;
  return ((valor - referencia) / referencia) * 100;
}

export function ultimaLeitura(leituras) {
  return leituras.length ? leituras[leituras.length - 1] : null;
}

/** Leituras de [inicio, fim]. */
export function recortar(leituras, inicio, fim) {
  return leituras.filter((l) => l.data >= inicio && l.data <= fim);
}
