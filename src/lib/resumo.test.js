import { describe, expect, it } from "vitest";
import { dicas, janela, resumoCondominio, resumoImovel } from "./resumo.js";
import { gerarLeituras } from "./simulacao.js";

const agora = new Date(2026, 10, 20, 15, 7);
const { desde, ate } = janela(agora);

describe("resumoImovel", () => {
  const leituras = gerarLeituras("Ap104", { inicio: desde, fim: ate });
  const r = resumoImovel(leituras, agora);

  it("considera recente a leitura dos últimos 15 minutos", () => {
    expect(r.leituraRecente).toBe(true);
    expect(r.ultima.data.getHours()).toBe(15);
  });

  it("tem 30 dias de histórico que somam o total", () => {
    expect(r.dias).toHaveLength(30);
    expect(r.dias.reduce((s, d) => s + d.kWh, 0)).toBeCloseTo(r.kWh30);
    expect(r.dias.at(-1).dia.getDate()).toBe(20);
  });

  it("marca a leitura como antiga quando o sensor parou", () => {
    const antigas = leituras.filter((l) => l.data < new Date(2026, 10, 19));
    expect(resumoImovel(antigas, agora).leituraRecente).toBe(false);
  });

  it("lida com imóvel sem leituras", () => {
    const vazio = resumoImovel([], agora);
    expect(vazio.temDados).toBe(false);
    expect(vazio.kWh30).toBe(0);
    expect(dicas(vazio, 200)).toEqual([]);
  });
});

describe("resumoCondominio", () => {
  const imoveis = ["Ap101", "Ap102", "Ap103"].map((id, i) => ({
    id,
    moradores: i === 2 ? [] : [`u${i}`],
    leituras: gerarLeituras(id, { inicio: desde, fim: ate, ocupado: i !== 2 }),
  }));
  const c = resumoCondominio({ nome: "Teste", imoveis }, agora);

  it("calcula a média só entre imóveis ocupados", () => {
    expect(c.totalOcupados).toBe(2);
    expect(c.mediaOcupados30).toBeCloseTo((c.imoveis[0].kWh30 + c.imoveis[1].kWh30) / 2);
    expect(c.imoveis[2].variacao).toBeNull();
  });

  it("soma a potência atual de todos os imóveis com leitura recente", () => {
    expect(c.totalAgoraW).toBe(c.imoveis.reduce((s, i) => s + i.agoraW, 0));
  });

  it("o histórico diário do condomínio soma o total", () => {
    expect(c.dias.reduce((s, d) => s + d.kWh, 0)).toBeCloseTo(c.kWh30);
  });
});
