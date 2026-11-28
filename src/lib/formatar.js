const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const diaCurto = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });
const diaSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
const dataLonga = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });
const dataHora = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const fmtW = (w) => `${inteiro.format(w)} W`;
export const fmtKW = (w) => `${decimal.format(w / 1000)} kW`;
export const fmtV = (v) => (v == null ? "—" : `${decimal.format(v)} V`);
export const fmtA = (a) => (a == null ? "—" : `${decimal.format(a)} A`);
export const fmtNumero = (n) => inteiro.format(n);
export const fmtKWh = (kwh) => `${kwh >= 100 ? inteiro.format(kwh) : decimal.format(kwh)} kWh`;
export const fmtBRL = (v) => moeda.format(v);
export const fmtHora = (d) => hora.format(d);
export const fmtDiaCurto = (d) => diaCurto.format(d);
export const fmtDiaSemana = (d) => diaSemana.format(d).replace(".", "");
export const fmtDataLonga = (d) => dataLonga.format(d);
export const fmtDataHora = (d) => dataHora.format(d);

export function fmtPercentual(p) {
  if (p == null) return "—";
  const arredondado = Math.round(p);
  const sinal = arredondado > 0 ? "+" : arredondado < 0 ? "−" : "";
  return `${sinal}${inteiro.format(Math.abs(arredondado))}%`;
}

/** "12% a mais que", "5% a menos que", "Igual a". */
export function fmtComparacao(p, referencia) {
  const arredondado = Math.round(p ?? 0);
  if (arredondado === 0) return `Igual a ${referencia}`;
  return `${Math.abs(arredondado)}% a ${arredondado > 0 ? "mais" : "menos"} que ${referencia}`;
}

export function primeiroNome(nome = "") {
  return nome.trim().split(/\s+/)[0] ?? "";
}

export const NOMES_CARGO = { morador: "Morador", sindico: "Síndico" };
