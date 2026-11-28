import { fmtKWh, fmtPercentual } from "../lib/formatar.js";

// O condomínio desenhado como a fachada de um prédio à noite: cada janela é um
// apartamento, acesa com uma cor que diz como ele consome em relação à média.

export const FAIXAS = [
  { ate: -15, cor: "#2BB673", rotulo: "Bem abaixo da média" },
  { ate: -5, cor: "#8FD9AF", rotulo: "Abaixo" },
  { ate: 5, cor: "#E4F3EA", rotulo: "Na média" },
  { ate: 15, cor: "#F6D47A", rotulo: "Acima" },
  { ate: Infinity, cor: "#E9A80C", rotulo: "Bem acima da média" },
];

export function corDaJanela(variacao) {
  if (variacao == null) return null;
  return FAIXAS.find((f) => variacao <= f.ate).cor;
}

function andares(imoveis, porAndar) {
  const ordenados = [...imoveis].sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
  const linhas = [];
  for (let i = 0; i < ordenados.length; i += porAndar) linhas.push(ordenados.slice(i, i + porAndar));
  return linhas.reverse(); // primeiro andar embaixo
}

function descricao(imovel, destaque) {
  const partes = [imovel.id];
  if (imovel.id === destaque) partes.push("seu apartamento");
  if (imovel.variacao == null) partes.push("sem morador");
  else partes.push(`${fmtKWh(imovel.kWh30)} em 30 dias`, `${fmtPercentual(imovel.variacao)} em relação à média`);
  return partes.join(", ");
}

function Janela({ imovel, selecionado, destaque, aoSelecionar, compacta, atraso }) {
  const cor = corDaJanela(imovel.variacao);
  const vazio = cor == null;
  const ativa = selecionado === imovel.id;
  const sua = destaque === imovel.id;

  const estilo = {
    background: vazio ? "#1B4438" : cor,
    boxShadow: vazio ? "inset 0 0 0 1px rgba(255,255,255,0.06)" : `0 0 18px -4px ${cor}`,
    animationDelay: atraso != null ? `${atraso}ms` : undefined,
  };

  const conteudo = (
    <>
      <span className={`font-display font-semibold leading-none ${compacta ? "text-[10px]" : "text-xs sm:text-sm"}`}>{imovel.id}</span>
      {!compacta && (
        <span className="numero mt-1 hidden text-[11px] leading-none opacity-80 sm:block">
          {vazio ? "vazio" : fmtKWh(imovel.kWh30)}
        </span>
      )}
      {sua && (
        <span className="absolute -right-1.5 -top-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold leading-none text-tinta shadow">
          você
        </span>
      )}
    </>
  );

  const classes = `relative flex flex-col items-center justify-center rounded-md ${compacta ? "aspect-[3/2]" : "aspect-[4/3]"} ${
    vazio ? "text-white/35" : "text-tinta"
  } ${atraso != null ? "janela-acende" : ""} ${ativa ? "ring-2 ring-white ring-offset-2 ring-offset-tinta" : ""}`;

  if (!aoSelecionar) {
    return (
      <div className={classes} style={estilo}>
        {conteudo}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => aoSelecionar(ativa ? null : imovel.id)}
      aria-pressed={ativa}
      aria-label={descricao(imovel, destaque)}
      className={`${classes} transition-transform hover:-translate-y-0.5 focus-visible:ring-white focus-visible:ring-offset-tinta`}
      style={estilo}
    >
      {conteudo}
    </button>
  );
}

/**
 * imoveis: [{ id, kWh30, variacao }] (variacao null = sem morador)
 * aoSelecionar: torna as janelas clicáveis
 * destaque: id do apartamento de quem está vendo
 * acender: anima as janelas acendendo uma a uma
 */
export default function Fachada({ imoveis, porAndar = 4, selecionado, aoSelecionar, destaque, compacta = false, acender = false, rotulo }) {
  const linhas = andares(imoveis, porAndar);
  let indice = 0;

  return (
    <figure className="select-none" role={aoSelecionar ? "group" : "img"} aria-label={rotulo}>
      {/* platibanda */}
      <div className="mx-auto h-2 w-[86%] rounded-t-md bg-[#0C2620]" aria-hidden="true" />
      <div className={`rounded-t-xl bg-tinta ${compacta ? "p-2.5" : "p-3 sm:p-4"}`}>
        <div className={`grid ${compacta ? "gap-1.5" : "gap-2 sm:gap-2.5"}`}>
          {linhas.map((linha, i) => (
            <div key={i} className={`grid ${compacta ? "gap-1.5" : "gap-2 sm:gap-2.5"}`} style={{ gridTemplateColumns: `repeat(${porAndar}, minmax(0, 1fr))` }}>
              {linha.map((imovel) => (
                <Janela
                  key={imovel.id}
                  imovel={imovel}
                  selecionado={selecionado}
                  destaque={destaque}
                  aoSelecionar={aoSelecionar}
                  compacta={compacta}
                  atraso={acender ? 120 + 70 * indice++ : null}
                />
              ))}
            </div>
          ))}
        </div>
        {/* térreo com a portaria */}
        <div className={`mt-2.5 flex items-end justify-center border-t border-white/10 ${compacta ? "h-5 pt-1" : "h-8 pt-1.5"}`} aria-hidden="true">
          <div className={`rounded-t-sm bg-[#2A5A4C] ${compacta ? "h-4 w-5" : "h-6 w-8"}`} />
        </div>
      </div>
      <div className="h-1.5 rounded-b bg-[#0C2620]" aria-hidden="true" />
    </figure>
  );
}

export function LegendaFachada({ className = "" }) {
  return (
    <ul className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-tinta-suave ${className}`}>
      {FAIXAS.map((f) => (
        <li key={f.rotulo} className="flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-sm" style={{ background: f.cor }} aria-hidden="true" />
          {f.rotulo}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="h-2.5 w-3.5 rounded-sm bg-[#1B4438]" aria-hidden="true" />
        Sem morador
      </li>
    </ul>
  );
}
