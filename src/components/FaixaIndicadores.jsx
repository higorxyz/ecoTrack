/**
 * Indicadores lado a lado, separados por linhas finas, sem caixas individuais.
 * itens: [{ rotulo, valor, detalhe?, tom? }] (3 ou 4 itens)
 *
 * 3 itens: empilhados no celular, uma linha a partir de sm.
 * 4 itens: grade 2×2 até lg, uma linha a partir de lg.
 * O recuo à esquerda só existe em quem tem uma linha à esquerda, para o texto alinhar com o título da página.
 */
const LAYOUT = {
  3: {
    grade: "sm:grid-cols-3",
    item: "[&:not(:first-child)]:border-t sm:[&:not(:first-child)]:border-t-0 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:pl-5",
  },
  4: {
    grade: "grid-cols-2 lg:grid-cols-4",
    item: "even:border-l even:pl-4 sm:even:pl-5 [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0 lg:[&:not(:first-child)]:border-l lg:[&:not(:first-child)]:pl-5",
  },
};

export default function FaixaIndicadores({ itens, className = "" }) {
  const { grade, item: classeItem } = LAYOUT[itens.length] ?? LAYOUT[3];
  return (
    <dl className={`grid border-y border-linha ${grade} ${className}`}>
      {itens.map((item) => (
        <div key={item.rotulo} className={`border-linha py-4 pr-4 sm:py-5 ${classeItem}`}>
          <dt className="text-sm text-tinta-suave">{item.rotulo}</dt>
          <dd className={`numero mt-1 text-2xl font-semibold tracking-tight sm:text-[1.7rem] ${item.tom ?? ""}`}>{item.valor}</dd>
          {item.detalhe && <dd className="mt-1 text-sm leading-snug text-tinta-suave">{item.detalhe}</dd>}
        </div>
      ))}
    </dl>
  );
}
