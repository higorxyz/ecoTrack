import { Suspense, lazy } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { SessaoProvider } from "./contexto/Sessao.jsx";
import { AvisoProvider } from "./components/Aviso.jsx";
import { Carregando } from "./components/Estados.jsx";
import Layout from "./components/Layout.jsx";
import LimiteDeErro from "./components/LimiteDeErro.jsx";
import RotaProtegida from "./components/RotaProtegida.jsx";
import Login from "./pages/Login.jsx";

const Painel = lazy(() => import("./pages/Painel.jsx"));
const Admin = lazy(() => import("./pages/Admin.jsx"));
const Perfil = lazy(() => import("./pages/Perfil.jsx"));

function NaoEncontrado() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="numero text-6xl font-bold text-folha-600">404</p>
      <h1 className="text-2xl font-semibold">Esta página não existe</h1>
      <Link to="/" className="botao-primario">
        Ir para o início
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <SessaoProvider>
        <AvisoProvider>
          <LimiteDeErro>
          <Suspense fallback={<Carregando tela />}>
            <Routes>
              <Route path="/" element={<Login />} />
              <Route
                element={
                  <RotaProtegida>
                    <Layout />
                  </RotaProtegida>
                }
              >
                <Route path="/dashboard" element={<Painel />} />
                <Route path="/perfil" element={<Perfil />} />
                <Route
                  path="/admin"
                  element={
                    <RotaProtegida apenasSindico>
                      <Admin />
                    </RotaProtegida>
                  }
                />
              </Route>
              <Route path="*" element={<NaoEncontrado />} />
            </Routes>
          </Suspense>
          </LimiteDeErro>
        </AvisoProvider>
      </SessaoProvider>
    </BrowserRouter>
  );
}
