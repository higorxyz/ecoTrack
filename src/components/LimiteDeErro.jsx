import { Component } from "react";

/** Mostra uma tela de recuperação em vez de uma página em branco quando algo quebra. */
export default class LimiteDeErro extends Component {
  state = { erro: null };

  static getDerivedStateFromError(erro) {
    return { erro };
  }

  componentDidCatch(erro, info) {
    console.error("Erro inesperado na interface:", erro, info.componentStack);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-semibold">Algo deu errado nesta tela</h1>
        <p className="max-w-md text-tinta-suave">Recarregue a página. Se o problema continuar, saia e entre de novo.</p>
        <button type="button" className="botao-primario" onClick={() => window.location.reload()}>
          Recarregar página
        </button>
      </div>
    );
  }
}
