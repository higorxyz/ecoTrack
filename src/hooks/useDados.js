import { useCallback, useEffect, useState } from "react";
import { useSessao } from "../contexto/Sessao.jsx";
import { janela } from "../lib/resumo.js";
import { comTempoLimite } from "../lib/errosFirebase.js";

const arredondarMinuto = () => {
  const d = new Date();
  d.setSeconds(0, 0);
  return d;
};

/**
 * Hora atual arredondada ao minuto. No modo demonstração avança sozinha a cada minuto;
 * com o Firebase fica fixa até recarregar a página, para não multiplicar leituras no Firestore.
 */
export function useAgora() {
  const { modoDemo } = useSessao();
  const [agora, setAgora] = useState(arredondarMinuto);
  useEffect(() => {
    if (!modoDemo) return undefined;
    const id = setInterval(() => setAgora(arredondarMinuto()), 60_000);
    return () => clearInterval(id);
  }, [modoDemo]);
  return agora;
}

/**
 * Executa `carregar(fonte, perfil, desde, ate)` sempre que a sessão ou o minuto mudam.
 * Recarregamentos em segundo plano não voltam a mostrar o estado de carregamento.
 */
export function useCarregar(carregar, agora) {
  const { fonte, perfil } = useSessao();
  const [estado, setEstado] = useState({ dados: null, erro: null, carregando: true });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!fonte || !perfil) return undefined;
    let ativo = true;
    const { desde, ate } = janela(agora);
    comTempoLimite(carregar(fonte, perfil, desde, ate), 20_000)
      .then((dados) => ativo && setEstado({ dados, erro: null, carregando: false }))
      .catch((erro) => {
        console.error(erro);
        if (ativo) setEstado((e) => ({ ...e, erro, carregando: false }));
      });
    return () => {
      ativo = false;
    };
    // `carregar` deve ser estável (definido fora do componente).
  }, [fonte, perfil, agora, tentativa, carregar]);

  const tentarDeNovo = useCallback(() => {
    setEstado({ dados: null, erro: null, carregando: true });
    setTentativa((t) => t + 1);
  }, []);

  /** Busca de novo mantendo os dados atuais na tela. */
  const recarregar = useCallback(() => setTentativa((t) => t + 1), []);

  return { ...estado, tentarDeNovo, recarregar };
}
