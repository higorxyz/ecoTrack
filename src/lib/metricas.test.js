import { describe, expect, it } from "vitest";
import {
  consumoPorDia,
  consumoPorPeriodo,
  custoEstimado,
  energiaKWh,
  normalizarLeitura,
  normalizarLeituras,
  paraData,
  variacaoPercentual,
} from "./metricas.js";

const leitura = (data, potenciaW) => ({ data, potenciaW, tensaoV: 220, correnteA: potenciaW / 220, idSensor: "s" });

describe("paraData", () => {
  it("aceita Timestamp do Firestore, objeto {seconds}, string ISO e Date", () => {
    const ref = new Date("2024-11-20T10:00:00Z");
    expect(paraData({ toDate: () => ref })).toEqual(ref);
    expect(paraData({ seconds: ref.getTime() / 1000, nanoseconds: 0 })).toEqual(ref);
    expect(paraData("2024-11-20T10:00:00.000Z")).toEqual(ref);
    expect(paraData(ref)).toEqual(ref);
  });

  it("devolve null para valores inválidos", () => {
    expect(paraData(undefined)).toBeNull();
    expect(paraData("não é data")).toBeNull();
  });
});

describe("normalizarLeitura", () => {
  it("lê o campo legado dataLetura e converte números gravados como texto", () => {
    const n = normalizarLeitura({ dataLetura: "2024-11-20T10:00:00.000Z", potenciaW: "1250", tensaoV: 220, correnteA: "5.68", idSensor: "sensor-1" });
    expect(n).toEqual({
      data: new Date("2024-11-20T10:00:00.000Z"),
      potenciaW: 1250,
      tensaoV: 220,
      correnteA: 5.68,
      idSensor: "sensor-1",
    });
  });

  it("descarta leituras sem data ou sem potência", () => {
    expect(normalizarLeitura({ potenciaW: 100 })).toBeNull();
    expect(normalizarLeitura({ dataLeitura: new Date(), potenciaW: "abc" })).toBeNull();
  });

  it("normalizarLeituras ordena por data e remove inválidas", () => {
    const lista = normalizarLeituras([
      { dataLeitura: new Date(2024, 0, 1, 12), potenciaW: 2 },
      { potenciaW: 9 },
      { dataLeitura: new Date(2024, 0, 1, 10), potenciaW: 1 },
    ]);
    expect(lista.map((l) => l.potenciaW)).toEqual([1, 2]);
  });
});

describe("energiaKWh", () => {
  it("integra potência constante: 1000 W por 2 h = 2 kWh", () => {
    const l = [leitura(new Date(2024, 0, 1, 10), 1000), leitura(new Date(2024, 0, 1, 11), 1000), leitura(new Date(2024, 0, 1, 12), 1000)];
    expect(energiaKWh(l, new Date(2024, 0, 1, 0), new Date(2024, 0, 2, 0))).toBeCloseTo(2);
  });

  it("usa a média entre leituras (trapézio)", () => {
    const l = [leitura(new Date(2024, 0, 1, 10), 0), leitura(new Date(2024, 0, 1, 11), 2000)];
    expect(energiaKWh(l, new Date(2024, 0, 1, 0), new Date(2024, 0, 2, 0))).toBeCloseTo(1);
  });

  it("recorta o intervalo pedido", () => {
    const l = [leitura(new Date(2024, 0, 1, 10), 1000), leitura(new Date(2024, 0, 1, 12), 1000)];
    expect(energiaKWh(l, new Date(2024, 0, 1, 11), new Date(2024, 0, 1, 12))).toBeCloseTo(1);
  });

  it("não inventa consumo em lacunas longas entre leituras", () => {
    const l = [leitura(new Date(2024, 0, 1, 0), 1000), leitura(new Date(2024, 0, 3, 0), 1000)];
    expect(energiaKWh(l, new Date(2024, 0, 1), new Date(2024, 0, 4))).toBe(0);
  });
});

describe("consumoPorDia", () => {
  it("agrupa a energia por dia local, do mais antigo ao mais recente", () => {
    const l = [];
    for (let h = 0; h <= 48; h++) l.push(leitura(new Date(2024, 0, 1, h), h < 24 ? 1000 : 500));
    const dias = consumoPorDia(l, new Date(2024, 0, 2, 23, 59), 2);
    expect(dias.map((d) => d.dia.getDate())).toEqual([1, 2]);
    expect(dias[0].kWh).toBeCloseTo(24, 0);
    expect(dias[1].kWh).toBeCloseTo(12, 0);
  });
});

describe("consumoPorPeriodo", () => {
  it("separa madrugada, manhã, tarde e noite", () => {
    const l = [];
    for (let h = 0; h <= 24; h++) l.push(leitura(new Date(2024, 0, 1, h), h >= 18 ? 3000 : 1000));
    const p = consumoPorPeriodo(l, new Date(2024, 0, 1), new Date(2024, 0, 2));
    expect(p.madrugada).toBeCloseTo(6, 0);
    expect(p.manha).toBeCloseTo(6, 0);
    // 12h–17h a 1000 W + a rampa das 17h às 18h (média de 2000 W)
    expect(p.tarde).toBeCloseTo(7, 0);
    expect(p.noite).toBeGreaterThan(15);
  });
});

describe("custo e variação", () => {
  it("custoEstimado multiplica pela tarifa", () => {
    expect(custoEstimado(100, 0.9)).toBeCloseTo(90);
  });

  it("variacaoPercentual compara com a referência", () => {
    expect(variacaoPercentual(90, 100)).toBeCloseTo(-10);
    expect(variacaoPercentual(5, 0)).toBeNull();
  });
});
