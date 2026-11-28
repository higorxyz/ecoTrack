// Mensagens para os erros do Firebase Authentication que o usuário pode encontrar
// nas telas de login, cadastro e recuperação de senha.
const MENSAGENS = {
  "auth/invalid-credential": "E-mail ou senha incorretos.",
  "auth/invalid-login-credentials": "E-mail ou senha incorretos.",
  "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/user-not-found": "E-mail ou senha incorretos.",
  "auth/invalid-email": "Esse e-mail não parece válido. Confira se digitou certo.",
  "auth/missing-email": "Digite seu e-mail.",
  "auth/missing-password": "Digite sua senha.",
  "auth/email-already-in-use": "Já existe uma conta com esse e-mail. Entre com ela ou recupere a senha.",
  "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/user-disabled": "Essa conta foi desativada. Fale com o síndico do seu condomínio.",
  "auth/too-many-requests": "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
  "auth/network-request-failed": "Sem conexão com o servidor. Verifique sua internet.",
  "auth/operation-not-allowed": "Login por e-mail e senha não está ativado neste projeto.",
  "auth/invalid-api-key": "A configuração do Firebase deste site está incorreta.",
  "permission-denied": "O servidor recusou a operação por falta de permissão.",
};

export function mensagemDeErro(erro) {
  const codigo = erro?.code ?? "";
  // O Firebase devolve a chave inválida como "auth/api-key-not-valid.-please-pass-a-valid-api-key."
  if (codigo.startsWith("auth/api-key-not-valid")) return MENSAGENS["auth/invalid-api-key"];
  if (erro?.message === "tempo-esgotado") return "O servidor demorou demais para responder. Verifique sua conexão e tente de novo.";
  return MENSAGENS[codigo] ?? "Algo deu errado. Tente de novo em instantes.";
}

/** Rejeita se a promessa não terminar em `ms` (o Firestore fica tentando para sempre quando está offline). */
export function comTempoLimite(promessa, ms = 12_000) {
  let timer;
  return Promise.race([
    promessa,
    new Promise((_, rejeitar) => {
      timer = setTimeout(() => rejeitar(new Error("tempo-esgotado")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
