import { createContext, useCallback, useContext, useRef, useState } from "react";
import Icone from "./Icone.jsx";

const AvisoContext = createContext(() => {});

/** Mensagens curtas de confirmação ou erro no canto da tela. */
export function AvisoProvider({ children }) {
  const [aviso, setAviso] = useState(null);
  const timer = useRef();

  const avisar = useCallback((mensagem, tipo = "sucesso") => {
    clearTimeout(timer.current);
    setAviso({ mensagem, tipo, id: Date.now() });
    timer.current = setTimeout(() => setAviso(null), 5000);
  }, []);

  return (
    <AvisoContext.Provider value={avisar}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6">
        {aviso && (
          <div
            key={aviso.id}
            role={aviso.tipo === "erro" ? "alert" : "status"}
            className={`pointer-events-auto flex max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-sm text-white shadow-painel ${
              aviso.tipo === "erro" ? "bg-alerta-700" : "bg-tinta"
            }`}
          >
            <span className="flex-1">{aviso.mensagem}</span>
            <button type="button" onClick={() => setAviso(null)} className="-m-1 rounded p-1 opacity-80 hover:opacity-100">
              <Icone nome="fechar" className="h-4 w-4" titulo="Fechar aviso" />
            </button>
          </div>
        )}
      </div>
    </AvisoContext.Provider>
  );
}

export const useAviso = () => useContext(AvisoContext);
