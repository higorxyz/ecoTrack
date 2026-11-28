import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useSessao } from "../contexto/Sessao.jsx";
import Icone from "./Icone.jsx";
import Logo from "./Logo.jsx";

function useLinks() {
  const { ehSindico } = useSessao();
  return [
    { to: "/dashboard", icone: "casa", rotulo: "Meu consumo" },
    ...(ehSindico ? [{ to: "/admin", icone: "predio", rotulo: "Condomínio" }] : []),
    { to: "/perfil", icone: "usuario", rotulo: "Perfil" },
  ];
}

export default function Layout() {
  const { perfil, modoDemo, sair } = useSessao();
  const links = useLinks();
  const navegar = useNavigate();

  const aoSair = async () => {
    await sair();
    navegar("/", { replace: true });
  };

  return (
    <div className="min-h-screen">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>

      <header className="sticky top-0 z-30 border-b border-linha bg-nevoa/85 backdrop-blur-md">
        <div className="h-1 bg-marca" aria-hidden="true" />
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-4 sm:h-16 sm:px-6">
          <Logo />
          <nav aria-label="Principal" className="hidden h-full items-stretch gap-6 md:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end
                className={({ isActive }) =>
                  `flex items-center border-b-2 pt-0.5 text-sm font-medium transition-colors ${
                    isActive ? "border-folha-600 text-tinta" : "border-transparent text-tinta-suave hover:text-tinta"
                  }`
                }
              >
                {l.rotulo}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-semibold">{perfil?.nome}</p>
              <p className="text-xs text-tinta-suave">
                {perfil?.imovel}, {perfil?.condominioNome}
              </p>
            </div>
            <button
              type="button"
              onClick={aoSair}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium text-tinta-suave hover:bg-white hover:text-tinta"
            >
              <Icone nome="sair" className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">Sair</span>
              <span className="sr-only sm:hidden">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {modoDemo && (
        <div className="border-b border-lilas-300/60 bg-lilas-100">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm sm:px-6">
            <p>
              <strong className="font-semibold">Demonstração.</strong>{" "}
              <span className="text-tinta-suave">Condomínio fictício com dados simulados; o que você alterar some ao sair.</span>
            </p>
            <button type="button" onClick={aoSair} className="font-semibold text-lilas-600 underline-offset-2 hover:underline">
              Sair da demonstração
            </button>
          </div>
        </div>
      )}

      <main id="conteudo" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10 md:pb-20">
        <Outlet />
      </main>

      {/* Navegação inferior no celular, ao alcance do polegar */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex max-w-md">
          {links.map((l) => (
            <li key={l.to} className="flex-1">
              <NavLink
                to={l.to}
                end
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? "text-folha-700" : "text-tinta-suave"}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`rounded-full px-4 py-1 transition-colors ${isActive ? "bg-folha-100" : ""}`}>
                      <Icone nome={l.icone} className="h-5 w-5" />
                    </span>
                    {l.rotulo}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
