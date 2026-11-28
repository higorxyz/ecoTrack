// Resumos prontos para as telas, calculados a partir das leituras normalizadas.

import {
  PERIODOS,
  consumoPorDia,
  consumoPorPeriodo,
  custoEstimado,
  energiaKWh,
  inicioDoDia,
  recortar,
  somarDias,
  ultimaLeitura,
  variacaoPercentual,
} from "./metricas.js";

export const DIAS_HISTORICO = 30;

/** Uma leitura com mais de 1 hora já não representa "agora". */
const LEITURA_RECENTE_MS = 60 * 60_000;

/** Janela de dados que as telas pedem às fontes. */
export function janela(agora) {
  return { desde: inicioDoDia(somarDias(agora, -DIAS_HISTORICO)), ate: agora };
}

export function resumoImovel(leituras, agora) {
  const hoje = inicioDoDia(agora);
  const ontem = somarDias(hoje, -1);
  const inicio30 = somarDias(hoje, -(DIAS_HISTORICO - 1));
  const ultima = ultimaLeitura(leituras);
  const dias = consumoPorDia(leituras, agora, DIAS_HISTORICO);
  const kWh30 = dias.reduce((s, d) => s + d.kWh, 0);

  return {
    ultima,
    leituraRecente: Boolean(ultima && agora - ultima.data <= LEITURA_RECENTE_MS),
    temDados: leituras.length > 1,
    hojeKWh: energiaKWh(leituras, hoje, agora),
    ontemAteAgoraKWh: energiaKWh(leituras, ontem, somarDias(agora, -1)),
    kWh30,
    custo30: custoEstimado(kWh30),
    dias,
    periodos: consumoPorPeriodo(leituras, inicio30, agora),
    curvaHoje: recortar(leituras, hoje, agora),
    // Sem a leitura das 0h de hoje, que fecharia a curva de ontem de volta no início do eixo.
    curvaOntem: leituras.filter((l) => l.data >= ontem && l.data < hoje),
  };
}

export function resumoCondominio(condominio, agora) {
  const imoveis = condominio.imoveis.map((imovel) => {
    const r = resumoImovel(imovel.leituras, agora);
    return {
      id: imovel.id,
      moradores: imovel.moradores,
      ocupado: imovel.moradores.length > 0,
      agoraW: r.leituraRecente ? r.ultima.potenciaW : null,
      kWh30: r.kWh30,
      dias: r.dias,
    };
  });

  const ocupados = imoveis.filter((i) => i.ocupado);
  const kWh30 = imoveis.reduce((s, i) => s + i.kWh30, 0);
  const mediaOcupados30 = ocupados.length ? ocupados.reduce((s, i) => s + i.kWh30, 0) / ocupados.length : 0;

  const dias = Array.from({ length: DIAS_HISTORICO }, (_, d) => ({
    dia: imoveis[0]?.dias[d]?.dia ?? somarDias(inicioDoDia(agora), d - DIAS_HISTORICO + 1),
    kWh: imoveis.reduce((s, i) => s + (i.dias[d]?.kWh ?? 0), 0),
    mediaOcupado: ocupados.length ? ocupados.reduce((s, i) => s + (i.dias[d]?.kWh ?? 0), 0) / ocupados.length : 0,
  }));

  const comLeitura = imoveis.filter((i) => i.agoraW != null);

  return {
    nome: condominio.nome,
    imoveis: imoveis.map((i) => ({ ...i, variacao: i.ocupado ? variacaoPercentual(i.kWh30, mediaOcupados30) : null })),
    totalAgoraW: comLeitura.length ? comLeitura.reduce((s, i) => s + i.agoraW, 0) : null,
    kWh30,
    custo30: custoEstimado(kWh30),
    mediaOcupados30,
    totalImoveis: imoveis.length,
    totalOcupados: ocupados.length,
    dias,
  };
}

const KWH_BANHO_5MIN_MES = (4400 * (5 / 60) * 30) / 1000; // ≈ 11 kWh

/** Até duas dicas, a partir do padrão de consumo do imóvel. */
export function dicas(resumo, mediaCondominio30) {
  const lista = [];
  const totalPeriodos = Object.values(resumo.periodos).reduce((s, v) => s + v, 0);
  if (!totalPeriodos) return lista;

  const variacao = variacaoPercentual(resumo.kWh30, mediaCondominio30);
  if (variacao != null && variacao > 15) {
    lista.push({
      id: "acima",
      titulo: `${Math.round(variacao)}% acima da média do condomínio`,
      texto: "Nos últimos 30 dias você consumiu mais que a média dos apartamentos ocupados. O consumo por horário mostra onde começar.",
    });
  } else if (variacao != null && variacao < -10) {
    lista.push({
      id: "abaixo",
      titulo: `${Math.round(Math.abs(variacao))}% abaixo da média do condomínio`,
      texto: "Nos últimos 30 dias você consumiu menos que a média dos apartamentos ocupados.",
    });
  }

  const noite = resumo.periodos.noite / totalPeriodos;
  if (noite >= 0.4) {
    lista.push({
      id: "noite",
      titulo: `${Math.round(noite * 100)}% do consumo acontece à noite`,
      texto: `Entre 18h e 24h somam-se chuveiro elétrico, fogão e TV. Cada banho 5 minutos mais curto economiza cerca de ${Math.round(KWH_BANHO_5MIN_MES)} kWh por mês por pessoa.`,
    });
  }

  const horasMadrugada = 6 * (resumo.dias.filter((d) => d.kWh > 0).length || 1);
  const mediaMadrugadaW = (resumo.periodos.madrugada * 1000) / horasMadrugada;
  if (lista.length < 2 && mediaMadrugadaW > 140) {
    lista.push({
      id: "standby",
      titulo: `${Math.round(mediaMadrugadaW)} W em média de madrugada`,
      texto: "É o consumo da casa parada: geladeira, roteador e aparelhos em standby. Tirar da tomada o que não está em uso reduz essa base.",
    });
  }

  return lista.slice(0, 2);
}

export { PERIODOS };
