import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { firebaseConfigurado } from "../services/firebase.js";
import { fonteDemo, UID_DEMO } from "../services/fonteDemo.js";

const SessaoContext = createContext(null);
const CHAVE_DEMO = "ecotrack:demo";

const papelDemoSalvo = () => {
  const papel = sessionStorage.getItem(CHAVE_DEMO);
  return papel && UID_DEMO[papel] ? papel : null;
};

// status: "carregando" | "anonimo" | "autenticado" | "sem-perfil"
export function SessaoProvider({ children }) {
  const [status, setStatus] = useState("carregando");
  const [perfil, setPerfil] = useState(null);
  const [fonte, setFonte] = useState(null);

  // Último usuário informado pelo Firebase, para voltar a ele ao sair da demonstração.
  const usuarioFirebase = useRef(null);
  const fonteFirebaseRef = useRef(null);
  const firebasePronto = useRef(!firebaseConfigurado);

  const aplicarUsuarioFirebase = useCallback(async (usuario) => {
    const fonteFirebase = fonteFirebaseRef.current;
    if (!usuario || !fonteFirebase) {
      setPerfil(null);
      setFonte(null);
      setStatus("anonimo");
      return;
    }
    setStatus("carregando");
    try {
      let dados = await fonteFirebase.perfil(usuario.uid);
      // No cadastro o login acontece antes de o perfil ser gravado: espera um pouco por ele.
      const contaNova = Date.now() - new Date(usuario.metadata?.creationTime ?? 0).getTime() < 60_000;
      for (let tentativa = 0; !dados && contaNova && tentativa < 8; tentativa++) {
        await new Promise((r) => setTimeout(r, 500));
        dados = await fonteFirebase.perfil(usuario.uid);
      }
      if (papelDemoSalvo()) return;
      setFonte(fonteFirebase);
      setPerfil(dados);
      setStatus(dados ? "autenticado" : "sem-perfil");
    } catch (erro) {
      console.error("Erro ao carregar o perfil:", erro);
      setFonte(fonteFirebase);
      setPerfil(null);
      setStatus("sem-perfil");
    }
  }, []);

  const iniciarDemo = useCallback(async (papel) => {
    setStatus("carregando");
    const dados = await fonteDemo.perfil(UID_DEMO[papel]);
    setFonte(fonteDemo);
    setPerfil(dados);
    setStatus("autenticado");
  }, []);

  useEffect(() => {
    let cancelado = false;
    let pararDeObservar = () => {};

    const papel = papelDemoSalvo();
    if (papel) iniciarDemo(papel);
    else if (!firebaseConfigurado) setStatus("anonimo");

    if (firebaseConfigurado) {
      import("../services/fonteFirebase.js")
        .then(async ({ fonteFirebase }) => {
          if (cancelado) return;
          fonteFirebaseRef.current = fonteFirebase;
          const parar = await fonteFirebase.observarSessao((usuario) => {
            usuarioFirebase.current = usuario;
            firebasePronto.current = true;
            if (!cancelado && !papelDemoSalvo()) aplicarUsuarioFirebase(usuario);
          });
          if (cancelado) parar();
          else pararDeObservar = parar;
        })
        .catch((erro) => {
          console.error("Não foi possível iniciar o Firebase:", erro);
          firebasePronto.current = true;
          if (!papelDemoSalvo()) setStatus("anonimo");
        });
    }

    return () => {
      cancelado = true;
      pararDeObservar();
    };
  }, [iniciarDemo, aplicarUsuarioFirebase]);

  const entrarDemo = useCallback(
    async (papel) => {
      fonteDemo.reiniciar();
      sessionStorage.setItem(CHAVE_DEMO, papel);
      await iniciarDemo(papel);
    },
    [iniciarDemo],
  );

  const sair = useCallback(async () => {
    if (fonte?.modo === "demo") {
      sessionStorage.removeItem(CHAVE_DEMO);
      if (firebasePronto.current) await aplicarUsuarioFirebase(usuarioFirebase.current);
      else setStatus("carregando"); // o observador do Firebase vai definir o estado
      return;
    }
    if (fonte?.sair) await fonte.sair();
  }, [fonte, aplicarUsuarioFirebase]);

  const recarregarPerfil = useCallback(async () => {
    if (!fonte || !perfil) return;
    setPerfil(await fonte.perfil(perfil.uid));
  }, [fonte, perfil]);

  const valor = useMemo(
    () => ({
      status,
      perfil,
      fonte,
      modoDemo: fonte?.modo === "demo",
      ehSindico: perfil?.cargo === "sindico",
      entrarDemo,
      sair,
      recarregarPerfil,
    }),
    [status, perfil, fonte, entrarDemo, sair, recarregarPerfil],
  );

  return <SessaoContext.Provider value={valor}>{children}</SessaoContext.Provider>;
}

export function useSessao() {
  const ctx = useContext(SessaoContext);
  if (!ctx) throw new Error("useSessao precisa estar dentro de <SessaoProvider>");
  return ctx;
}
