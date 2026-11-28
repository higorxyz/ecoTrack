import { useState } from "react";
import { useSessao } from "../contexto/Sessao.jsx";
import { useAviso } from "../components/Aviso.jsx";
import { NOMES_CARGO, fmtDataLonga } from "../lib/formatar.js";
import { paraData } from "../lib/metricas.js";

function Dado({ rotulo, children }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm text-tinta-suave">{rotulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function dataDeNascimento(valor) {
  if (!valor) return "—";
  const [a, m, d] = String(valor).split("-").map(Number);
  return a && m && d ? fmtDataLonga(new Date(a, m - 1, d)) : String(valor);
}

export default function Perfil() {
  const { perfil, fonte, modoDemo, recarregarPerfil } = useSessao();
  const avisar = useAviso();
  const [nome, setNome] = useState(perfil.nome ?? "");
  const [salvando, setSalvando] = useState(false);

  const nomeLimpo = nome.trim().replace(/\s+/g, " ");
  const alterado = nomeLimpo !== perfil.nome;
  const valido = nomeLimpo.length >= 2;
  const criadoEm = paraData(perfil.dataCriacao);

  const salvar = async (e) => {
    e.preventDefault();
    if (!alterado || !valido) return;
    setSalvando(true);
    try {
      await fonte.atualizarNome(perfil.uid, nomeLimpo);
      await recarregarPerfil();
      avisar("Nome atualizado.");
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível salvar o nome. Tente de novo.", "erro");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Seu perfil</h1>
        <p className="mt-1 text-tinta-suave">Como você aparece para o síndico e no painel.</p>
      </header>

      <form onSubmit={salvar} className="painel p-6 sm:p-8" noValidate>
        <label htmlFor="nome" className="rotulo">
          Nome
        </label>
        <input
          id="nome"
          className="campo"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoComplete="name"
          aria-invalid={!valido}
          aria-describedby={!valido ? "nome-erro" : undefined}
        />
        {!valido && (
          <p id="nome-erro" className="mt-1.5 text-sm text-alerta-700">
            Digite seu nome.
          </p>
        )}
        <div className="mt-5 flex items-center gap-3">
          <button type="submit" className="botao-primario" disabled={!alterado || !valido || salvando}>
            {salvando ? "Salvando…" : "Salvar nome"}
          </button>
          {alterado && !salvando && (
            <button type="button" className="botao-secundario" onClick={() => setNome(perfil.nome)}>
              Desfazer
            </button>
          )}
        </div>
      </form>

      <section aria-labelledby="titulo-dados" className="painel mt-6 px-6 py-2 sm:px-8">
        <h2 id="titulo-dados" className="sr-only">
          Dados da conta
        </h2>
        <dl className="divide-y divide-linha">
          <Dado rotulo="E-mail">{perfil.email}</Dado>
          <Dado rotulo="Apartamento">{perfil.imovel}</Dado>
          <Dado rotulo="Condomínio">{perfil.condominioNome}</Dado>
          <Dado rotulo="Cargo">{NOMES_CARGO[perfil.cargo] ?? perfil.cargo}</Dado>
          <Dado rotulo="Data de nascimento">{dataDeNascimento(perfil.dataNascimento)}</Dado>
          {criadoEm && <Dado rotulo="Conta criada em">{fmtDataLonga(criadoEm)}</Dado>}
        </dl>
      </section>

      <p className="mt-4 text-sm text-tinta-suave">
        {modoDemo
          ? "Na demonstração, a alteração do nome vale até você sair."
          : "Para trocar de apartamento ou de e-mail, fale com o síndico do seu condomínio."}
      </p>
    </div>
  );
}
