#!/usr/bin/env node
// Popula o Firestore com um condomínio e leituras simuladas de sensores.
// Usa o mesmo simulador do modo demonstração (src/lib/simulacao.js).
//
// Requer uma chave de conta de serviço do Firebase (Configurações do projeto >
// Contas de serviço > Gerar nova chave privada). Nunca faça commit desse arquivo.
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed -- [opções]
//
// Opções:
//   --condominio=recantoDosPassaros   id do documento do condomínio
//   --nome="Recanto dos Pássaros"     nome exibido
//   --imoveis=20                      quantidade de apartamentos (Ap101, Ap102, ...)
//   --dias=7                          dias de histórico até agora
//   --intervalo=60                    minutos entre leituras
//   --simular                         só mostra o que seria gravado

import { applicationDefault, initializeApp } from "firebase-admin/app";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { gerarLeituras } from "../src/lib/simulacao.js";

function lerOpcoes(argv) {
  const opcoes = {
    condominio: "recantoDosPassaros",
    nome: "Recanto dos Pássaros",
    imoveis: 20,
    dias: 7,
    intervalo: 60,
    simular: false,
  };
  for (const arg of argv) {
    const [chave, valor] = arg.replace(/^--/, "").split("=");
    if (chave === "simular") opcoes.simular = true;
    else if (chave in opcoes) opcoes[chave] = typeof opcoes[chave] === "number" ? Number(valor) : valor;
    else {
      console.error(`Opção desconhecida: ${arg}`);
      process.exit(1);
    }
  }
  return opcoes;
}

async function main() {
  const o = lerOpcoes(process.argv.slice(2));
  const fim = new Date();
  const inicio = new Date(fim.getTime() - o.dias * 24 * 3_600_000);
  const imoveis = Array.from({ length: o.imoveis }, (_, i) => `Ap${101 + i}`);
  const porImovel = Math.floor((o.dias * 24 * 60) / o.intervalo) + 1;

  console.log(
    `Condomínio "${o.nome}" (${o.condominio}): ${imoveis.length} apartamentos, ` +
      `${o.dias} dias a cada ${o.intervalo} min ≈ ${porImovel * imoveis.length} leituras.`,
  );
  if (o.simular) {
    console.log("Modo --simular: nada foi gravado.");
    return;
  }
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error("Defina GOOGLE_APPLICATION_CREDENTIALS com o caminho da chave da conta de serviço.");
    process.exit(1);
  }

  initializeApp({ credential: applicationDefault() });
  const db = getFirestore();
  const refCondominio = db.collection("condominios").doc(o.condominio);
  await refCondominio.set({ nome: o.nome }, { merge: true });

  let lote = db.batch();
  let noLote = 0;
  let total = 0;
  const gravar = async () => {
    if (!noLote) return;
    await lote.commit();
    total += noLote;
    process.stdout.write(`\r${total} leituras gravadas`);
    lote = db.batch();
    noLote = 0;
  };

  for (const imovel of imoveis) {
    const refImovel = refCondominio.collection("imoveis").doc(imovel);
    // merge: não apaga a lista de moradores de quem já se cadastrou
    lote.set(refImovel, { idSensor: `sensor-${imovel.replace(/\D/g, "")}` }, { merge: true });
    noLote++;
    for (const l of gerarLeituras(imovel, { inicio, fim, passoMin: o.intervalo })) {
      // O nome do campo (dataLetura) é mantido por compatibilidade com os dados de 2024.
      lote.set(refImovel.collection("consumo").doc(`leitura-${l.data.getTime()}`), {
        dataLetura: Timestamp.fromDate(l.data),
        potenciaW: l.potenciaW,
        tensaoV: l.tensaoV,
        correnteA: l.correnteA,
        idSensor: l.idSensor,
      });
      if (++noLote >= 450) await gravar();
    }
  }
  await gravar();
  console.log("\nPronto.");
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
