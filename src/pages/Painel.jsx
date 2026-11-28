import { useMemo, useState } from "react";
import { useSessao } from "../contexto/Sessao.jsx";
import { useAgora, useCarregar } from "../hooks/useDados.js";
import { DIAS_HISTORICO, PERIODOS, dicas, resumoCondominio, resumoImovel } from "../lib/resumo.js";
import { fmtA, fmtBRL, fmtComparacao, fmtDataHora, fmtHora, fmtKW, fmtKWh, fmtNumero, fmtPercentual, fmtV, primeiroNome } from "../lib/formatar.js";
import { variacaoPercentual } from "../lib/metricas.js";
import { Carregando, EstadoVazio, Erro } from "../components/Estados.jsx";
import { GraficoCurvaDia, GraficoDias, LegendaGrafico, CORES_GRAFICO } from "../components/Graficos.jsx";
import FaixaIndicadores from "../components/FaixaIndicadores.jsx";
import Fachada, { LegendaFachada } from "../components/Fachada.jsx";
import Icone from "../components/Icone.jsx";

async function carregarPainel(fonte, perfil, desde, ate) {
  const [leituras, condominio] = await Promise.all([
    fonte.leiturasImovel(perfil.condominio, perfil.imovel, desde, ate),
    // A comparação com o condomínio é um extra: se falhar, o painel continua.
    fonte.condominio(perfil.condominio, desde, ate).catch((erro) => {
      console.warn("Sem dados do condomínio:", erro);
      return null;
    }),
  ]);
  return { leituras, condominio };
}

const VISOES = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "7d", rotulo: "7 dias" },
  { id: "30d", rotulo: "30 dias" },
];

function Seletor({ valor, aoMudar }) {
  return (
    <div role="radiogroup" aria-label="Período do gráfico" className="inline-flex rounded-xl bg-nevoa p-1">
      {VISOES.map((v) => (
        <button
          key={v.id}
          type="button"
          role="radio"
          aria-checked={valor === v.id}
          onClick={() => aoMudar(v.id)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            valor === v.id ? "bg-white text-tinta shadow-sm" : "text-tinta-suave hover:text-tinta"
          }`}
        >
          {v.rotulo}
        </button>
      ))}
    </div>
  );
}

function LeituraAgora({ resumo, agora }) {
  const { ultima, leituraRecente } = resumo;
  return (
    <div>
      <p className="flex items-center gap-2 text-sm font-medium text-tinta-suave">
        {leituraRecente ? (
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-folha-500 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-folha-500" />
          </span>
        ) : (
          <span className="h-2.5 w-2.5 rounded-full bg-tinta-fraca" aria-hidden="true" />
        )}
        {leituraRecente ? `Agora, leitura das ${fmtHora(ultima.data)}` : `Última leitura, ${fmtDataHora(ultima.data)}`}
      </p>
      <p className="numero mt-2 text-[5.5rem] font-bold leading-[0.85] tracking-tighter sm:text-[7.5rem]">
        {fmtNumero(ultima.potenciaW)}
        <span className="ml-2 align-top text-3xl font-semibold tracking-normal text-tinta-suave sm:text-4xl">W</span>
      </p>
      <p className="mt-4 text-sm text-tinta-suave">
        Tensão de <span className="numero font-semibold text-tinta">{fmtV(ultima.tensaoV)}</span> e corrente de{" "}
        <span className="numero font-semibold text-tinta">{fmtA(ultima.correnteA)}</span>
        {ultima.idSensor && <> no {ultima.idSensor}</>}.
      </p>
      {!leituraRecente && <p className="mt-1 text-xs text-tinta-fraca">Nenhuma leitura na última hora. Atualizado às {fmtHora(agora)}.</p>}
    </div>
  );
}

function Periodos({ periodos }) {
  const total = Object.values(periodos).reduce((s, v) => s + v, 0);
  const maior = PERIODOS.reduce((a, b) => (periodos[b.id] > periodos[a.id] ? b : a));
  return (
    <ul className="space-y-4">
      {PERIODOS.map((p) => {
        const parte = total ? periodos[p.id] / total : 0;
        const destaque = p.id === maior.id;
        return (
          <li key={p.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span>
                <span className="font-semibold">{p.nome}</span> <span className="text-tinta-fraca">{p.faixa}</span>
              </span>
              <span className="numero text-tinta-suave">{Math.round(parte * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-nevoa">
              <div className={`h-full rounded-full ${destaque ? "bg-folha-600" : "bg-folha-100"}`} style={{ width: `${Math.max(parte * 100, 1.5)}%` }} />
            </div>
            <p className="numero mt-1 text-xs text-tinta-fraca">{fmtKWh(periodos[p.id])}</p>
          </li>
        );
      })}
    </ul>
  );
}

export default function Painel() {
  const { perfil } = useSessao();
  const agora = useAgora();
  const { dados, erro, carregando, tentarDeNovo } = useCarregar(carregarPainel, agora);
  const [visao, setVisao] = useState("hoje");

  const calculos = useMemo(() => {
    if (!dados) return null;
    const resumo = resumoImovel(dados.leituras, agora);
    const condominio = dados.condominio ? resumoCondominio(dados.condominio, agora) : null;
    return { resumo, condominio, dicas: dicas(resumo, condominio?.mediaOcupados30) };
  }, [dados, agora]);

  const cabecalho = (
    <header className="mb-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Olá, {primeiroNome(perfil.nome)}</h1>
      <p className="mt-1 text-tinta-suave">
        Consumo de energia do {perfil.imovel}, no {perfil.condominioNome}.
      </p>
    </header>
  );

  if (carregando) return <>{cabecalho}<Carregando texto="Lendo os sensores…" /></>;
  if (erro && !dados) return <>{cabecalho}<Erro erro={erro} aoTentarDeNovo={tentarDeNovo} /></>;

  const { resumo, condominio } = calculos;

  if (!resumo.temDados) {
    return (
      <>
        {cabecalho}
        <div className="painel">
          <EstadoVazio titulo="Ainda não há leituras do seu imóvel" icone="raio">
            <p>
              Nenhum dado do sensor do {perfil.imovel} chegou nos últimos {DIAS_HISTORICO} dias. Assim que ele enviar leituras,
              o consumo aparece aqui.
            </p>
          </EstadoVazio>
        </div>
      </>
    );
  }

  const variacaoCond = condominio ? variacaoPercentual(resumo.kWh30, condominio.mediaOcupados30) : null;
  const variacaoOntem = variacaoPercentual(resumo.hojeKWh, resumo.ontemAteAgoraKWh);
  const media7 = condominio?.dias.slice(-7).map((d) => d.mediaOcupado);
  const media30 = condominio?.dias.map((d) => d.mediaOcupado);
  const parteNoCondominio =
    condominio?.totalAgoraW && resumo.leituraRecente ? (resumo.ultima.potenciaW / condominio.totalAgoraW) * 100 : null;

  const indicadores = [
    {
      rotulo: "Hoje",
      valor: fmtKWh(resumo.hojeKWh),
      detalhe: variacaoOntem != null ? `${fmtComparacao(variacaoOntem, "ontem")} até ${fmtHora(agora)}` : null,
    },
    { rotulo: `Últimos ${DIAS_HISTORICO} dias`, valor: fmtKWh(resumo.kWh30), detalhe: `Cerca de ${fmtBRL(resumo.custo30)} na conta` },
  ];
  if (variacaoCond != null) {
    indicadores.push({
      rotulo: "Comparado ao prédio",
      valor: fmtPercentual(variacaoCond),
      tom: variacaoCond > 10 ? "text-ambar-700" : variacaoCond < -5 ? "text-folha-700" : "",
      detalhe: `Média de ${fmtKWh(condominio.mediaOcupados30)} por apartamento`,
    });
  }

  return (
    <>
      {cabecalho}

      <section aria-label="Resumo" className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)] lg:items-end lg:gap-12">
        <LeituraAgora resumo={resumo} agora={agora} />
        <FaixaIndicadores itens={indicadores} />
      </section>

      <section aria-labelledby="titulo-grafico" className="painel mt-10 p-5 sm:p-8">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="titulo-grafico" className="text-xl font-semibold">
              {visao === "hoje" ? "Potência ao longo do dia" : "Consumo por dia"}
            </h2>
            <div className="mt-2">
              {visao === "hoje" ? (
                <LegendaGrafico
                  itens={[
                    { rotulo: "Hoje", cor: CORES_GRAFICO.folha },
                    { rotulo: "Ontem", cor: CORES_GRAFICO.fraca, tracejado: true },
                  ]}
                />
              ) : (
                <LegendaGrafico
                  itens={[
                    { rotulo: "Seu consumo", cor: CORES_GRAFICO.folhaClara },
                    { rotulo: "Hoje, até agora", cor: CORES_GRAFICO.ceu },
                    ...(condominio ? [{ rotulo: "Média dos apartamentos", cor: CORES_GRAFICO.lilas, tracejado: true }] : []),
                  ]}
                />
              )}
            </div>
          </div>
          <Seletor valor={visao} aoMudar={setVisao} />
        </div>
        {visao === "hoje" && (
          <GraficoCurvaDia
            hoje={resumo.curvaHoje}
            ontem={resumo.curvaOntem}
            descricao={`Potência do imóvel hoje, de 0h até ${fmtHora(agora)}, comparada com ontem.`}
          />
        )}
        {visao === "7d" && (
          <GraficoDias
            dias={resumo.dias.slice(-7)}
            referencia={media7}
            rotuloBarras="Seu consumo"
            rotuloReferencia="Média dos apartamentos"
            descricao="Consumo diário dos últimos 7 dias em kWh."
          />
        )}
        {visao === "30d" && (
          <GraficoDias
            dias={resumo.dias}
            referencia={media30}
            rotuloBarras="Seu consumo"
            rotuloReferencia="Média dos apartamentos"
            descricao="Consumo diário dos últimos 30 dias em kWh."
          />
        )}
      </section>

      <div className={`mt-6 grid gap-6 ${condominio ? "xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]" : ""}`}>
        <div className="painel grid md:grid-cols-2 md:divide-x md:divide-linha">
          <section aria-labelledby="titulo-periodos" className="p-5 sm:p-7">
            <h2 id="titulo-periodos" className="text-lg font-semibold">
              Em que horário você mais gasta
            </h2>
            <p className="mb-5 mt-1 text-sm text-tinta-suave">Últimos {DIAS_HISTORICO} dias, por faixa de horário.</p>
            <Periodos periodos={resumo.periodos} />
          </section>

          <section aria-labelledby="titulo-dicas" className="border-t border-linha p-5 sm:p-7 md:border-t-0">
            <h2 id="titulo-dicas" className="text-lg font-semibold">
              O que os números dizem
            </h2>
            {calculos.dicas.length ? (
              <ul className="mt-5 space-y-6">
                {calculos.dicas.map((d) => (
                  <li key={d.id} className="flex gap-3.5">
                    <span className="mt-0.5 h-fit rounded-lg bg-folha-50 p-1.5 text-folha-700">
                      <Icone nome="folha" className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-semibold leading-snug">{d.titulo}</p>
                      <p className="mt-1 text-sm text-tinta-suave">{d.texto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-tinta-suave">Seu consumo está dentro do esperado para o prédio.</p>
            )}
          </section>
        </div>

        {condominio && (
          <section
            aria-labelledby="titulo-predio"
            className="painel p-5 sm:p-7 md:grid md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center md:gap-8 xl:block"
          >
            <div className="md:order-2 xl:order-none">
              <h2 id="titulo-predio" className="text-lg font-semibold">
                Seu apartamento no prédio
              </h2>
              <p className="mb-5 mt-1 text-sm text-tinta-suave md:mb-0 xl:mb-5">
                {condominio.totalAgoraW != null ? (
                  <>
                    Agora o {condominio.nome} soma <span className="numero font-semibold text-tinta">{fmtKW(condominio.totalAgoraW)}</span>
                    {parteNoCondominio != null && <>; o seu apartamento responde por {Math.round(parteNoCondominio)}% disso</>}.
                  </>
                ) : (
                  `Consumo dos últimos ${DIAS_HISTORICO} dias em relação à média.`
                )}
              </p>
              <LegendaFachada className="mt-5 hidden md:flex xl:hidden" />
            </div>
            <div className="mx-auto max-w-[15rem] md:mx-0 md:w-full xl:mx-auto">
              <Fachada
                imoveis={condominio.imoveis}
                destaque={perfil.imovel}
                compacta
                rotulo={`Fachada do prédio com ${condominio.totalImoveis} apartamentos coloridos pelo consumo dos últimos ${DIAS_HISTORICO} dias; o seu é o ${perfil.imovel}.`}
              />
            </div>
            <LegendaFachada className="mt-5 md:hidden xl:flex" />
          </section>
        )}
      </div>
    </>
  );
}
