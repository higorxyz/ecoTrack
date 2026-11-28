import { describe, expect, it } from "vitest";
import { gerarLeituras, potenciaEm } from "./simulacao.js";
import { energiaKWh } from "./metricas.js";

describe("simulação de sensores", () => {
  it("é determinística: o mesmo imóvel e horário geram a mesma leitura", () => {
    const quando = new Date(2026, 10, 20, 19, 30);
    expect(potenciaEm("Ap104", quando)).toBe(potenciaEm("Ap104", quando));
  });

  it("imóveis diferentes têm perfis diferentes", () => {
    const quando = new Date(2026, 10, 20, 19, 30);
    const valores = new Set(["Ap101", "Ap102", "Ap103", "Ap104", "Ap105"].map((id) => potenciaEm(id, quando)));
    expect(valores.size).toBeGreaterThan(1);
  });

  it("consome mais à noite do que de madrugada, em média", () => {
    let noite = 0;
    let madrugada = 0;
    for (let d = 1; d <= 14; d++) {
      noite += potenciaEm("Ap110", new Date(2026, 10, d, 19, 0));
      madrugada += potenciaEm("Ap110", new Date(2026, 10, d, 3, 0));
    }
    expect(noite).toBeGreaterThan(madrugada * 2);
  });

  it("imóvel vazio consome bem menos", () => {
    const inicio = new Date(2026, 10, 1);
    const fim = new Date(2026, 10, 8);
    const ocupado = energiaKWh(gerarLeituras("Ap120", { inicio, fim }), inicio, fim);
    const vazio = energiaKWh(gerarLeituras("Ap120", { inicio, fim, ocupado: false }), inicio, fim);
    expect(vazio).toBeLessThan(ocupado / 3);
  });

  it("gera leituras a cada 15 minutos com tensão e corrente coerentes", () => {
    const inicio = new Date(2026, 10, 20, 0, 0);
    const fim = new Date(2026, 10, 20, 1, 0);
    const l = gerarLeituras("Ap104", { inicio, fim });
    expect(l).toHaveLength(5);
    for (const x of l) {
      expect(x.tensaoV).toBeGreaterThan(210);
      expect(x.tensaoV).toBeLessThan(230);
      expect(x.correnteA).toBeCloseTo(x.potenciaW / x.tensaoV, 1);
      expect(x.idSensor).toBe("sensor-104");
    }
  });

  it("um apartamento ocupado fica numa faixa realista de consumo mensal", () => {
    const inicio = new Date(2026, 9, 1);
    const fim = new Date(2026, 9, 31);
    const kwh = energiaKWh(gerarLeituras("Ap104", { inicio, fim }), inicio, fim);
    expect(kwh).toBeGreaterThan(80);
    expect(kwh).toBeLessThan(450);
  });
});
