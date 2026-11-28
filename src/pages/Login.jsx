import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSessao } from "../contexto/Sessao.jsx";
import { firebaseConfigurado } from "../services/firebase.js";
import { comTempoLimite, mensagemDeErro } from "../lib/errosFirebase.js";
import Icone from "../components/Icone.jsx";
import Logo from "../components/Logo.jsx";
import Fachada from "../components/Fachada.jsx";
import { gerarLeituras } from "../lib/simulacao.js";
import { energiaKWh, variacaoPercentual } from "../lib/metricas.js";

const carregarFonte = () => import("../services/fonteFirebase.js").then((m) => m.fonteFirebase);

function Campo({ id, rotulo, dica, children }) {
  return (
    <div>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      {children}
      {dica && (
        <p id={`${id}-dica`} className="mt-1.5 text-xs text-tinta-suave">
          {dica}
        </p>
      )}
    </div>
  );
}

function CampoSenha({ id, valor, aoMudar, autoComplete, dica }) {
  const [visivel, setVisivel] = useState(false);
  return (
    <Campo id={id} rotulo="Senha" dica={dica}>
      <div className="relative">
        <input
          id={id}
          type={visivel ? "text" : "password"}
          className="campo pr-12"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          autoComplete={autoComplete}
          aria-describedby={dica ? `${id}-dica` : undefined}
          required
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-tinta-suave hover:text-tinta"
        >
          <Icone nome={visivel ? "olhoFechado" : "olho"} titulo={visivel ? "Esconder senha" : "Mostrar senha"} />
        </button>
      </div>
    </Campo>
  );
}

function Mensagem({ tipo, children }) {
  if (!children) return null;
  const estilo = tipo === "erro" ? "bg-alerta-50 text-alerta-700" : "bg-folha-50 text-folha-800";
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${estilo}`}>
      {children}
    </p>
  );
}

function FormEntrar({ aoRecuperar }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      const fonte = await carregarFonte();
      await fonte.entrar(email.trim(), senha);
      // A sessão detecta o login e a tela redireciona sozinha.
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <Campo id="email" rotulo="E-mail">
        <input id="email" type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </Campo>
      <CampoSenha id="senha" valor={senha} aoMudar={setSenha} autoComplete="current-password" />
      <div className="flex justify-end">
        <button type="button" onClick={aoRecuperar} className="text-sm font-medium text-folha-700 hover:underline">
          Esqueci minha senha
        </button>
      </div>
      <Mensagem tipo="erro">{erro}</Mensagem>
      <button type="submit" className="botao-primario w-full py-3" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

function FormCadastro() {
  const [dados, setDados] = useState({ nome: "", dataNascimento: "", condominio: "", imovel: "", email: "", senha: "" });
  const [condominios, setCondominios] = useState(null);
  const [imoveis, setImoveis] = useState([]);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const mudar = (campo) => (e) => setDados((d) => ({ ...d, [campo]: e.target.value }));

  useEffect(() => {
    carregarFonte()
      .then((f) => comTempoLimite(f.listarCondominios()))
      .then(setCondominios)
      .catch((falha) => {
        console.error(falha);
        setCondominios([]);
        setErro("Não foi possível carregar a lista de condomínios. Recarregue a página para tentar de novo.");
      });
  }, []);

  useEffect(() => {
    setDados((d) => ({ ...d, imovel: "" }));
    setImoveis([]);
    if (!dados.condominio) return;
    let ativo = true;
    carregarFonte()
      .then((f) => comTempoLimite(f.listarImoveis(dados.condominio)))
      .then((lista) => ativo && setImoveis(lista))
      .catch((falha) => console.error(falha));
    return () => {
      ativo = false;
    };
  }, [dados.condominio]);

  const enviar = async (e) => {
    e.preventDefault();
    setErro("");
    const faltando = Object.entries(dados).find(([, v]) => !String(v).trim());
    if (faltando) {
      setErro("Preencha todos os campos para criar a conta.");
      return;
    }
    if (dados.senha.length < 6) {
      setErro("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    setEnviando(true);
    try {
      const fonte = await carregarFonte();
      await fonte.cadastrar({ ...dados, nome: dados.nome.trim(), email: dados.email.trim() });
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <Campo id="nome" rotulo="Nome">
        <input id="nome" className="campo" value={dados.nome} onChange={mudar("nome")} autoComplete="name" required />
      </Campo>
      <Campo id="nascimento" rotulo="Data de nascimento">
        <input id="nascimento" type="date" className="campo" value={dados.dataNascimento} onChange={mudar("dataNascimento")} autoComplete="bday" required />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <Campo id="condominio" rotulo="Condomínio">
          <select id="condominio" className="campo" value={dados.condominio} onChange={mudar("condominio")} disabled={!condominios} required>
            <option value="">{condominios ? "Selecione" : "Carregando…"}</option>
            {condominios?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="imovel" rotulo="Apartamento">
          <select id="imovel" className="campo" value={dados.imovel} onChange={mudar("imovel")} disabled={!dados.condominio || !imoveis.length} required>
            <option value="">Selecione</option>
            {imoveis.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo id="email-cadastro" rotulo="E-mail">
        <input id="email-cadastro" type="email" className="campo" value={dados.email} onChange={mudar("email")} autoComplete="email" required />
      </Campo>
      <CampoSenha
        id="senha-cadastro"
        valor={dados.senha}
        aoMudar={(senha) => setDados((d) => ({ ...d, senha }))}
        autoComplete="new-password"
        dica="Pelo menos 6 caracteres."
      />
      <Mensagem tipo="erro">{erro}</Mensagem>
      <button type="submit" className="botao-primario w-full py-3" disabled={enviando}>
        {enviando ? "Criando conta…" : "Criar conta"}
      </button>
    </form>
  );
}

function FormRecuperar({ aoVoltar }) {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState({ tipo: null, texto: "" });
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const fonte = await carregarFonte();
      await fonte.recuperarSenha(email.trim());
      // Mesma resposta exista ou não a conta, para não revelar quem está cadastrado.
      setEstado({ tipo: "ok", texto: `Se houver uma conta com ${email.trim()}, enviamos um link para criar uma nova senha.` });
    } catch (falha) {
      setEstado({ tipo: "erro", texto: mensagemDeErro(falha) });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Recuperar senha</h2>
        <p className="mt-1 text-sm text-tinta-suave">Enviaremos um link para o seu e-mail.</p>
      </div>
      <Campo id="email-recuperar" rotulo="E-mail">
        <input id="email-recuperar" type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </Campo>
      <Mensagem tipo={estado.tipo}>{estado.texto}</Mensagem>
      <button type="submit" className="botao-primario w-full py-3" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar link"}
      </button>
      <button type="button" onClick={aoVoltar} className="w-full text-sm font-medium text-folha-700 hover:underline">
        Voltar para o login
      </button>
    </form>
  );
}

function Demonstracao() {
  const { entrarDemo } = useSessao();
  const [abrindo, setAbrindo] = useState(null);

  const abrir = async (papel) => {
    setAbrindo(papel);
    await entrarDemo(papel);
  };

  const opcoes = [
    { papel: "morador", icone: "casa", titulo: "Ver como morador", texto: "O consumo de um apartamento" },
    { papel: "sindico", icone: "escudo", titulo: "Ver como síndico", texto: "O prédio inteiro e os moradores" },
  ];

  return (
    <section aria-labelledby="titulo-demo">
      <h2 id="titulo-demo" className="text-sm font-semibold">
        Conhecer sem cadastro
      </h2>
      <p className="mt-0.5 text-sm text-tinta-suave">Um condomínio fictício com 30 dias de leituras simuladas.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {opcoes.map((o) => (
          <button
            key={o.papel}
            type="button"
            onClick={() => abrir(o.papel)}
            disabled={Boolean(abrindo)}
            className="group flex items-start gap-3 rounded-xl border border-lilas-300 bg-lilas-100/60 p-3 text-left transition-colors hover:border-lilas-600 hover:bg-lilas-100 disabled:opacity-60"
          >
            <span className="rounded-lg bg-white p-1.5 text-lilas-600">
              <Icone nome={o.icone} className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{abrindo === o.papel ? "Abrindo…" : o.titulo}</span>
              <span className="block text-xs text-tinta-suave">{o.texto}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

// Apartamentos vazios na fachada ilustrativa, iguais aos da demonstração.
const VAZIOS = new Set(["Ap107", "Ap113", "Ap116", "Ap119"]);

/** Fachada "ao vivo": consumo das últimas 24 horas de cada apartamento simulado. */
function useFachadaAoVivo() {
  return useMemo(() => {
    const fim = new Date();
    const inicio = new Date(fim.getTime() - 24 * 3_600_000);
    const imoveis = Array.from({ length: 20 }, (_, i) => {
      const id = `Ap${101 + i}`;
      const ocupado = !VAZIOS.has(id);
      return { id, ocupado, kWh: energiaKWh(gerarLeituras(id, { inicio, fim, ocupado }), inicio, fim) };
    });
    const ocupados = imoveis.filter((i) => i.ocupado);
    const media = ocupados.reduce((s, i) => s + i.kWh, 0) / ocupados.length;
    return imoveis.map((i) => ({ id: i.id, kWh30: i.kWh, variacao: i.ocupado ? variacaoPercentual(i.kWh, media) : null }));
  }, []);
}

function PainelMarca() {
  const imoveis = useFachadaAoVivo();
  return (
    <div className="relative flex flex-col overflow-hidden bg-marca px-6 pb-8 pt-6 sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
      <div className="max-w-xl">
        <span className="mb-8 inline-flex rounded-full bg-white/90 py-1.5 pl-2 pr-3.5 shadow-sm lg:mb-14">
          <Logo />
        </span>
        <h1 className="font-display text-[2rem] font-bold leading-[1.05] tracking-tight text-tinta sm:text-5xl lg:text-[3.4rem]">
          A conta de luz do prédio, apartamento por apartamento.
        </h1>
        <p className="mt-4 max-w-md text-base text-tinta/80 sm:text-lg">
          O EcoTrack lê o sensor de cada apartamento e mostra quanto cada casa consome agora, no dia e no mês, e como ela se
          compara com a vizinhança.
        </p>
      </div>

      <div className="mt-auto hidden pt-8 lg:block">
        <div className="max-w-[17rem] xl:max-w-[19rem]">
          <Fachada imoveis={imoveis} compacta acender rotulo="Ilustração: fachada de um prédio com 20 apartamentos coloridos pelo consumo" />
        </div>
        <p className="mt-4 max-w-[19rem] text-sm text-tinta/75">
          Cada janela é um apartamento, colorido pelo consumo das últimas 24 horas em relação à média do prédio.
        </p>
      </div>
    </div>
  );
}

export default function Login() {
  const { status } = useSessao();
  const local = useLocation();
  const [modo, setModo] = useState("entrar");

  if (status === "autenticado") {
    const destino = local.state?.de && local.state.de !== "/" ? local.state.de : "/dashboard";
    return <Navigate to={destino} replace />;
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.1fr_1fr]">
      <PainelMarca />

      <main className="flex items-start justify-center px-6 py-8 sm:px-10 lg:items-center lg:py-12">
        <div className="w-full max-w-sm">
          {firebaseConfigurado ? (
            <>
              {modo === "recuperar" ? (
                <FormRecuperar aoVoltar={() => setModo("entrar")} />
              ) : (
                <>
                  <div role="group" aria-label="Acesso" className="mb-6 grid grid-cols-2 rounded-xl bg-nevoa p-1">
                    {[
                      ["entrar", "Entrar"],
                      ["cadastrar", "Criar conta"],
                    ].map(([id, rotulo]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={modo === id}
                        onClick={() => setModo(id)}
                        className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                          modo === id ? "bg-white text-tinta shadow-sm" : "text-tinta-suave hover:text-tinta"
                        }`}
                      >
                        {rotulo}
                      </button>
                    ))}
                  </div>
                  {modo === "entrar" ? <FormEntrar aoRecuperar={() => setModo("recuperar")} /> : <FormCadastro />}
                </>
              )}
              <div className="my-7 flex items-center gap-3 text-xs text-tinta-fraca" aria-hidden="true">
                <span className="h-px flex-1 bg-linha" />
                ou
                <span className="h-px flex-1 bg-linha" />
              </div>
            </>
          ) : (
            <p className="mb-6 rounded-xl bg-nevoa px-4 py-3 text-sm text-tinta-suave">
              O login está desativado porque este ambiente não tem o Firebase configurado. A demonstração funciona normalmente.
            </p>
          )}

          <Demonstracao />
        </div>
      </main>
    </div>
  );
}
