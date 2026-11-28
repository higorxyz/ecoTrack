import { useEffect, useMemo, useRef, useState } from "react";
import { useSessao } from "../contexto/Sessao.jsx";
import { useAgora, useCarregar } from "../hooks/useDados.js";
import { DIAS_HISTORICO, resumoCondominio, resumoImovel } from "../lib/resumo.js";
import { NOMES_CARGO, fmtA, fmtBRL, fmtHora, fmtKW, fmtKWh, fmtPercentual, fmtV, fmtW } from "../lib/formatar.js";
import { Carregando, Erro } from "../components/Estados.jsx";
import { GraficoCurvaDia, GraficoDias, LegendaGrafico, CORES_GRAFICO } from "../components/Graficos.jsx";
import Confirmacao from "../components/Confirmacao.jsx";
import Icone from "../components/Icone.jsx";
import FaixaIndicadores from "../components/FaixaIndicadores.jsx";
import Fachada, { LegendaFachada, corDaJanela } from "../components/Fachada.jsx";
import { useAviso } from "../components/Aviso.jsx";

async function carregarAdmin(fonte, perfil, desde, ate) {
  const [condominio, usuarios] = await Promise.all([
    fonte.condominio(perfil.condominio, desde, ate),
    fonte.usuarios(perfil.condominio),
  ]);
  return { condominio, usuarios };
}

const COLUNAS = [
  { id: "id", rotulo: "Apartamento" },
  { id: "morador", rotulo: "Moradores", ordenavel: false },
  { id: "agoraW", rotulo: "Agora", numerica: true },
  { id: "kWh30", rotulo: `${DIAS_HISTORICO} dias`, numerica: true },
  { id: "variacao", rotulo: "Comparado à média", numerica: true },
];

/** Barra centrada no zero: à direita acima da média, à esquerda abaixo. */
function BarraVariacao({ valor }) {
  if (valor == null) return <span className="text-sm text-tinta-fraca">Vazio</span>;
  const largura = Math.min(Math.abs(valor), 60) / 60 * 50;
  const acima = valor > 0;
  return (
    <div className="flex items-center justify-end gap-3">
      <span className={`numero w-12 text-right text-sm font-semibold ${valor > 10 ? "text-ambar-700" : valor < -10 ? "text-folha-700" : ""}`}>
        {fmtPercentual(valor)}
      </span>
      <div className="relative hidden h-2 w-28 rounded-full bg-nevoa sm:block" aria-hidden="true">
        <span className="absolute inset-y-0 left-1/2 w-px bg-linha" />
        <span
          className={`absolute inset-y-0 rounded-full ${acima ? "bg-ambar-500" : "bg-folha-500"}`}
          style={acima ? { left: "50%", width: `${largura}%` } : { right: "50%", width: `${largura}%` }}
        />
      </div>
    </div>
  );
}

function CabecalhoOrdenavel({ coluna, ordem, aoOrdenar }) {
  const ativa = ordem.coluna === coluna.id;
  const alinhamento = coluna.numerica ? "text-right" : "text-left";
  if (coluna.ordenavel === false) {
    return (
      <th scope="col" className={`px-4 py-3 font-medium ${alinhamento}`}>
        {coluna.rotulo}
      </th>
    );
  }
  return (
    <th scope="col" className={`px-4 py-3 font-medium ${alinhamento}`} aria-sort={ativa ? (ordem.crescente ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => aoOrdenar(coluna.id)}
        className={`inline-flex items-center gap-1 rounded hover:text-tinta ${coluna.numerica ? "flex-row-reverse" : ""} ${ativa ? "text-tinta" : ""}`}
      >
        {coluna.rotulo}
        <span aria-hidden="true" className={`text-xs ${ativa ? "" : "opacity-0"}`}>
          {ordem.crescente ? "▲" : "▼"}
        </span>
      </button>
    </th>
  );
}

function DetalheImovel({ imovel, condominio, nomes, agora, aoFechar }) {
  const leituras = condominio.imoveis.find((i) => i.id === imovel.id)?.leituras ?? [];
  const resumo = resumoImovel(leituras, agora);
  const ultimas = leituras.slice(-6).reverse();
  const ref = useRef(null);

  useEffect(() => {
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" });
  }, [imovel.id]);

  return (
    <section ref={ref} aria-labelledby="titulo-detalhe" className="painel mt-6 scroll-mt-24 p-6 sm:p-8">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="titulo-detalhe" className="text-xl font-semibold">
            {imovel.id}
          </h2>
          <p className="mt-1 text-sm text-tinta-suave">
            {nomes.length ? nomes.join(", ") : "Sem morador cadastrado"}; {fmtKWh(resumo.hojeKWh)} hoje, {fmtKWh(resumo.kWh30)} em{" "}
            {DIAS_HISTORICO} dias.
          </p>
        </div>
        <button type="button" className="botao-secundario px-3" onClick={aoFechar}>
          <Icone nome="fechar" className="h-4 w-4" />
          Fechar
        </button>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="mb-3">
            <LegendaGrafico
              itens={[
                { rotulo: "Hoje", cor: CORES_GRAFICO.folha },
                { rotulo: "Ontem", cor: CORES_GRAFICO.fraca, tracejado: true },
              ]}
            />
          </div>
          <GraficoCurvaDia hoje={resumo.curvaHoje} ontem={resumo.curvaOntem} descricao={`Potência do ${imovel.id} hoje, comparada com ontem.`} />
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-tinta-suave">Últimas leituras do sensor</h3>
          {ultimas.length ? (
            <table className="w-full text-sm">
              <thead className="text-left text-tinta-suave">
                <tr className="border-b border-linha">
                  <th scope="col" className="py-2 font-medium">Hora</th>
                  <th scope="col" className="py-2 text-right font-medium">Potência</th>
                  <th scope="col" className="py-2 text-right font-medium">Tensão</th>
                  <th scope="col" className="py-2 text-right font-medium">Corrente</th>
                </tr>
              </thead>
              <tbody className="numero">
                {ultimas.map((l) => (
                  <tr key={l.data.getTime()} className="border-b border-linha/60 last:border-0">
                    <td className="py-2">{fmtHora(l.data)}</td>
                    <td className="py-2 text-right">{fmtW(l.potenciaW)}</td>
                    <td className="py-2 text-right">{fmtV(l.tensaoV)}</td>
                    <td className="py-2 text-right">{fmtA(l.correnteA)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-tinta-suave">Nenhuma leitura recente.</p>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Admin() {
  const { perfil, fonte, modoDemo } = useSessao();
  const avisar = useAviso();
  const agora = useAgora();
  const { dados, erro, carregando, tentarDeNovo, recarregar } = useCarregar(carregarAdmin, agora);
  const [ordem, setOrdem] = useState({ coluna: "id", crescente: true });
  const [selecionado, setSelecionado] = useState(null);
  const [excluindo, setExcluindo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [usuariosLocais, setUsuariosLocais] = useState(null);

  const usuarios = usuariosLocais ?? dados?.usuarios ?? [];
  const resumo = useMemo(() => (dados ? resumoCondominio(dados.condominio, agora) : null), [dados, agora]);

  const nomesPorImovel = useMemo(() => {
    const mapa = {};
    for (const u of usuarios) (mapa[u.imovel] ??= []).push(u.nome);
    return mapa;
  }, [usuarios]);

  const imoveisOrdenados = useMemo(() => {
    if (!resumo) return [];
    const { coluna, crescente } = ordem;
    const lista = [...resumo.imoveis];
    lista.sort((a, b) => {
      const va = a[coluna];
      const vb = b[coluna];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const r = typeof va === "string" ? va.localeCompare(vb, "pt-BR", { numeric: true }) : va - vb;
      return crescente ? r : -r;
    });
    return lista;
  }, [resumo, ordem]);

  const ordenar = (coluna) =>
    setOrdem((o) => ({ coluna, crescente: o.coluna === coluna ? !o.crescente : coluna === "id" }));

  const cabecalho = (
    <header className="mb-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{perfil.condominioNome}</h1>
      <p className="mt-1 text-tinta-suave">Painel do síndico, com o consumo de todos os apartamentos.</p>
    </header>
  );

  if (carregando) return <>{cabecalho}<Carregando texto="Lendo os sensores do condomínio…" /></>;
  if (erro && !dados) return <>{cabecalho}<Erro erro={erro} aoTentarDeNovo={tentarDeNovo} /></>;

  const alterarCargo = async (usuario, cargo) => {
    const anterior = usuarios;
    setUsuariosLocais(usuarios.map((u) => (u.uid === usuario.uid ? { ...u, cargo } : u)));
    try {
      await fonte.alterarCargo(usuario.uid, cargo);
      avisar(`Cargo de ${usuario.nome} alterado para ${NOMES_CARGO[cargo]}.`);
    } catch (e) {
      console.error(e);
      setUsuariosLocais(anterior);
      avisar("Não foi possível alterar o cargo. Tente de novo.", "erro");
    }
  };

  const confirmarExclusao = async () => {
    setOcupado(true);
    try {
      await fonte.excluirMorador(excluindo);
      setUsuariosLocais(usuarios.filter((u) => u.uid !== excluindo.uid));
      avisar(`${excluindo.nome} foi removido do condomínio.`);
      setExcluindo(null);
      recarregar();
    } catch (e) {
      console.error(e);
      avisar("Não foi possível remover o morador. Tente de novo.", "erro");
    } finally {
      setOcupado(false);
    }
  };

  const imovelSelecionado = resumo.imoveis.find((i) => i.id === selecionado);

  const cargoSelect = (u, voce) => (
    <>
      <label className="sr-only" htmlFor={`cargo-${u.uid}`}>
        Cargo de {u.nome}
      </label>
      <select
        id={`cargo-${u.uid}`}
        value={u.cargo}
        disabled={voce}
        onChange={(e) => alterarCargo(u, e.target.value)}
        className="rounded-lg border border-linha bg-white px-3 py-1.5 text-sm disabled:bg-nevoa disabled:text-tinta-suave"
      >
        {Object.entries(NOMES_CARGO).map(([valor, nome]) => (
          <option key={valor} value={valor}>
            {nome}
          </option>
        ))}
      </select>
    </>
  );

  const botaoRemover = (u) => (
    <button
      type="button"
      onClick={() => setExcluindo(u)}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-alerta-700 hover:bg-alerta-50"
    >
      <Icone nome="lixeira" className="h-4 w-4" />
      Remover
    </button>
  );

  return (
    <>
      {cabecalho}

      <FaixaIndicadores
        itens={[
          {
            rotulo: "Potência agora",
            valor: resumo.totalAgoraW != null ? fmtKW(resumo.totalAgoraW) : "—",
            detalhe: resumo.totalAgoraW != null ? `Todos os apartamentos às ${fmtHora(agora)}` : "Sem leituras na última hora",
          },
          { rotulo: `Últimos ${DIAS_HISTORICO} dias`, valor: fmtKWh(resumo.kWh30), detalhe: `Cerca de ${fmtBRL(resumo.custo30)}` },
          { rotulo: "Média por apartamento", valor: fmtKWh(resumo.mediaOcupados30), detalhe: "Entre os ocupados" },
          {
            rotulo: "Ocupação",
            valor: `${resumo.totalOcupados} de ${resumo.totalImoveis}`,
            detalhe: `${usuarios.length} ${usuarios.length === 1 ? "morador cadastrado" : "moradores cadastrados"}`,
          },
        ]}
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
        <section aria-labelledby="titulo-fachada" className="painel p-5 sm:p-7">
          <h2 id="titulo-fachada" className="text-lg font-semibold">
            O prédio
          </h2>
          <p className="mb-5 mt-1 text-sm text-tinta-suave">
            Cada janela é um apartamento, colorido pelo consumo de {DIAS_HISTORICO} dias em relação à média. Toque numa janela para ver os
            detalhes.
          </p>
          <div className="mx-auto max-w-[19rem]">
            <Fachada
              imoveis={resumo.imoveis}
              selecionado={selecionado}
              aoSelecionar={setSelecionado}
              rotulo={`Fachada do ${resumo.nome}: ${resumo.totalImoveis} apartamentos`}
            />
          </div>
          <LegendaFachada className="mt-5" />
        </section>

        <section aria-labelledby="titulo-condominio" className="painel flex flex-col p-5 sm:p-7">
          <h2 id="titulo-condominio" className="text-lg font-semibold">
            Consumo do condomínio por dia
          </h2>
          <p className="mb-5 mt-1 text-sm text-tinta-suave">Soma de todos os apartamentos nos últimos {DIAS_HISTORICO} dias.</p>
          <div className="relative min-h-[16rem] flex-1 sm:min-h-[18rem]">
            <GraficoDias
              dias={resumo.dias}
              rotuloBarras="Condomínio"
              altura="absolute inset-0"
              descricao={`Consumo diário do condomínio nos últimos ${DIAS_HISTORICO} dias.`}
            />
          </div>
        </section>
      </div>

      {imovelSelecionado && (
        <DetalheImovel
          imovel={imovelSelecionado}
          condominio={dados.condominio}
          nomes={nomesPorImovel[imovelSelecionado.id] ?? []}
          agora={agora}
          aoFechar={() => setSelecionado(null)}
        />
      )}

      <section aria-labelledby="titulo-imoveis" className="painel mt-6 overflow-hidden">
        <div className="p-5 pb-4 sm:px-7 sm:pt-7">
          <h2 id="titulo-imoveis" className="text-lg font-semibold">
            Apartamentos
          </h2>
          <p className="mt-1 hidden text-sm text-tinta-suave md:block">Ordene pelas colunas para achar quem mais consome.</p>
          <div className="mt-3 flex items-center gap-2 md:hidden">
            <label htmlFor="ordem-movel" className="text-sm text-tinta-suave">
              Ordenar por
            </label>
            <select
              id="ordem-movel"
              value={`${ordem.coluna}:${ordem.crescente ? "asc" : "desc"}`}
              onChange={(e) => {
                const [coluna, sentido] = e.target.value.split(":");
                setOrdem({ coluna, crescente: sentido === "asc" });
              }}
              className="rounded-lg border border-linha bg-white px-3 py-1.5 text-sm"
            >
              <option value="id:asc">Apartamento</option>
              <option value="kWh30:desc">Maior consumo</option>
              <option value="variacao:desc">Mais acima da média</option>
              <option value="agoraW:desc">Maior potência agora</option>
            </select>
          </div>
        </div>

        {/* celular: lista */}
        <ul className="divide-y divide-linha border-t border-linha md:hidden">
          {imoveisOrdenados.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                aria-pressed={selecionado === i.id}
                onClick={() => setSelecionado(selecionado === i.id ? null : i.id)}
                className={`flex w-full items-center gap-3 px-5 py-3.5 text-left ${selecionado === i.id ? "bg-folha-50" : ""}`}
              >
                <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: corDaJanela(i.variacao) ?? "#C9D6D1" }} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{i.id}</span>
                  <span className="block truncate text-sm text-tinta-suave">{nomesPorImovel[i.id]?.join(", ") ?? "Sem morador"}</span>
                </span>
                <span className="text-right">
                  <span className="numero block font-semibold">{fmtKWh(i.kWh30)}</span>
                  <span className="numero block text-xs text-tinta-suave">
                    {i.variacao != null ? `${fmtPercentual(i.variacao)} da média` : "vazio"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        {/* telas maiores: tabela ordenável */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="border-y border-linha bg-nevoa/60 text-tinta-suave">
              <tr>
                {COLUNAS.map((c) => (
                  <CabecalhoOrdenavel key={c.id} coluna={c} ordem={ordem} aoOrdenar={ordenar} />
                ))}
              </tr>
            </thead>
            <tbody>
              {imoveisOrdenados.map((i) => {
                const ativo = selecionado === i.id;
                return (
                  <tr key={i.id} className={`border-b border-linha/70 last:border-0 ${ativo ? "bg-folha-50" : "hover:bg-nevoa/60"}`}>
                    <td className="px-4 py-3 sm:pl-7">
                      <button
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setSelecionado(ativo ? null : i.id)}
                        className="inline-flex items-center gap-2 font-semibold text-folha-800 hover:underline"
                      >
                        <span className="h-3 w-3 rounded-sm" style={{ background: corDaJanela(i.variacao) ?? "#C9D6D1" }} aria-hidden="true" />
                        {i.id}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-tinta-suave">{nomesPorImovel[i.id]?.join(", ") ?? <span className="text-tinta-fraca">Vazio</span>}</td>
                    <td className="numero px-4 py-3 text-right">{i.agoraW != null ? fmtW(i.agoraW) : "—"}</td>
                    <td className="numero px-4 py-3 text-right">{fmtKWh(i.kWh30)}</td>
                    <td className="px-4 py-3 sm:pr-7">
                      <BarraVariacao valor={i.variacao} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="titulo-moradores" className="painel mt-6 overflow-hidden">
        <div className="p-5 pb-4 sm:px-7 sm:pt-7">
          <h2 id="titulo-moradores" className="text-lg font-semibold">
            Moradores
          </h2>
          <p className="mt-1 text-sm text-tinta-suave">Síndicos têm acesso a este painel. Você não pode alterar o próprio cargo.</p>
        </div>

        <ul className="divide-y divide-linha border-t border-linha md:hidden">
          {usuarios.map((u) => {
            const voce = u.uid === perfil.uid;
            return (
              <li key={u.uid} className="px-5 py-4">
                <p className="font-semibold">
                  {u.nome} {voce && <span className="font-normal text-tinta-fraca">(você)</span>}
                </p>
                <p className="truncate text-sm text-tinta-suave">
                  {u.imovel}, {u.email}
                </p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  {cargoSelect(u, voce)}
                  {!voce && botaoRemover(u)}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="border-y border-linha bg-nevoa/60 text-left text-tinta-suave">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium sm:pl-7">
                  Nome
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Apartamento
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Cargo
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium sm:pr-7">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => {
                const voce = u.uid === perfil.uid;
                return (
                  <tr key={u.uid} className="border-b border-linha/70 last:border-0">
                    <td className="px-4 py-3 sm:pl-7">
                      <p className="font-semibold">
                        {u.nome} {voce && <span className="font-normal text-tinta-fraca">(você)</span>}
                      </p>
                      <p className="text-tinta-suave">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">{u.imovel}</td>
                    <td className="px-4 py-3">{cargoSelect(u, voce)}</td>
                    <td className="px-4 py-3 text-right sm:pr-7">{!voce && botaoRemover(u)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Confirmacao
        aberto={Boolean(excluindo)}
        titulo={`Remover ${excluindo?.nome ?? ""} do condomínio?`}
        rotuloConfirmar="Remover morador"
        perigoso
        ocupado={ocupado}
        aoConfirmar={confirmarExclusao}
        aoCancelar={() => setExcluindo(null)}
      >
        <p>
          O perfil sai da lista de moradores do {excluindo?.imovel}. O histórico de consumo continua no apartamento, porque pertence
          ao imóvel e não à pessoa.
        </p>
        {!modoDemo && <p>A conta de login só pode ser apagada pelo Console do Firebase.</p>}
      </Confirmacao>
    </>
  );
}
