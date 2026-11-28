import { useEffect, useRef } from "react";

/** Diálogo de confirmação acessível, baseado no <dialog> nativo. */
export default function Confirmacao({ aberto, titulo, children, rotuloConfirmar, perigoso = false, ocupado = false, aoConfirmar, aoCancelar }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberto && !dialogo.open) dialogo.showModal();
    if (!aberto && dialogo.open) dialogo.close();
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!ocupado) aoCancelar();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !ocupado) aoCancelar();
      }}
      aria-labelledby="confirmacao-titulo"
      className="w-[min(28rem,calc(100vw-2rem))] rounded-2xl p-0 text-tinta shadow-2xl backdrop:bg-tinta/40 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-6">
        <h2 id="confirmacao-titulo" className="text-xl font-semibold">
          {titulo}
        </h2>
        <div className="mt-3 space-y-2 text-sm text-tinta-suave">{children}</div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="botao-secundario" onClick={aoCancelar} disabled={ocupado} autoFocus>
            Cancelar
          </button>
          <button type="button" className={perigoso ? "botao-perigo" : "botao-primario"} onClick={aoConfirmar} disabled={ocupado}>
            {ocupado ? "Aguarde…" : rotuloConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  );
}
