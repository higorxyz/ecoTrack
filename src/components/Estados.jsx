import Icone from "./Icone.jsx";

export function Carregando({ texto = "Carregando…", tela = false }) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 text-tinta-suave ${tela ? "min-h-screen" : "py-16"}`}
    >
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-folha-100 border-t-folha-600" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  );
}

export function EstadoVazio({ titulo, children, icone = "info" }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 rounded-full bg-folha-50 p-3 text-folha-700">
        <Icone nome={icone} className="h-6 w-6" />
      </span>
      <h3 className="text-lg font-semibold">{titulo}</h3>
      {children && <div className="mt-2 max-w-md text-sm text-tinta-suave">{children}</div>}
    </div>
  );
}

export function Erro({ erro, aoTentarDeNovo }) {
  return (
    <div role="alert" className="painel flex flex-col items-start gap-3 border-alerta-600/30 bg-alerta-50 p-5 sm:flex-row sm:items-center">
      <div className="flex-1">
        <p className="font-semibold text-alerta-700">Não foi possível carregar os dados.</p>
        <p className="text-sm text-tinta-suave">
          {erro?.code === "permission-denied"
            ? "Sua conta não tem permissão para ver essas informações."
            : "Verifique sua conexão e tente de novo."}
        </p>
      </div>
      {aoTentarDeNovo && (
        <button type="button" className="botao-secundario" onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}
