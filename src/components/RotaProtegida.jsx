import { Navigate, useLocation } from "react-router-dom";
import { useSessao } from "../contexto/Sessao.jsx";
import { Carregando, EstadoVazio } from "./Estados.jsx";

export default function RotaProtegida({ children, apenasSindico = false }) {
  const { status, ehSindico, sair } = useSessao();
  const local = useLocation();

  if (status === "carregando") return <Carregando tela texto="Abrindo o EcoTrack…" />;
  if (status === "anonimo") return <Navigate to="/" replace state={{ de: local.pathname }} />;

  if (status === "sem-perfil") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="painel max-w-md">
          <EstadoVazio titulo="Seu cadastro está incompleto">
            <p>Encontramos sua conta de login, mas não o seu perfil de morador. Ele pode ter sido removido pelo síndico.</p>
            <button type="button" className="botao-secundario mt-5" onClick={sair}>
              Voltar ao login
            </button>
          </EstadoVazio>
        </div>
      </div>
    );
  }

  if (apenasSindico && !ehSindico) return <Navigate to="/dashboard" replace />;
  return children;
}
