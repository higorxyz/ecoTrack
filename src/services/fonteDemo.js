// Fonte de dados do modo demonstração: um condomínio fictício simulado no navegador.
// Alterações (cargo, nome, exclusão) valem só enquanto a aba estiver aberta.

import { gerarLeituras } from "../lib/simulacao.js";

export const CONDOMINIO_DEMO = { id: "recantoDosPassaros", nome: "Recanto dos Pássaros" };

// Imóveis sem morador continuam com geladeira/standby ligados, mas consomem pouco.
const MORADORES = {
  Ap101: ["Rafael Nunes", "sindico"],
  Ap102: ["Juliana Prado"],
  Ap103: ["Carlos Menezes"],
  Ap104: ["Eduardo Lima"],
  Ap105: ["Paulo Ribeiro"],
  Ap106: ["Beatriz Almeida"],
  Ap108: ["Thiago Moura"],
  Ap109: ["Larissa Fonseca"],
  Ap110: ["André Tavares"],
  Ap111: ["Camila Rocha"],
  Ap112: ["Marina Costa"],
  Ap114: ["Fernanda Duarte"],
  Ap115: ["Gustavo Pires"],
  Ap117: ["Helena Vasconcelos"],
  Ap118: ["Igor Santana"],
  Ap120: ["Natália Freitas"],
};

const IMOVEIS = Array.from({ length: 20 }, (_, i) => `Ap${101 + i}`);

const slug = (nome) =>
  nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, ".");

function estadoInicial() {
  const usuarios = Object.entries(MORADORES).map(([imovel, [nome, cargo = "morador"]], i) => ({
    uid: `demo-${imovel.toLowerCase()}`,
    nome,
    email: `${slug(nome)}@ecotrack.demo`,
    condominio: CONDOMINIO_DEMO.id,
    condominioNome: CONDOMINIO_DEMO.nome,
    imovel,
    cargo,
    dataNascimento: `${1970 + ((i * 7) % 30)}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
    dataCriacao: new Date(2024, 10, 22 + (i % 6), 9 + (i % 9)).toISOString(),
  }));
  return { usuarios };
}

let estado = estadoInicial();

export const UID_DEMO = { morador: "demo-ap112", sindico: "demo-ap101" };

const espera = (valor) => new Promise((r) => setTimeout(() => r(structuredClone(valor)), 120));

function ocupado(imovelId) {
  return estado.usuarios.some((u) => u.imovel === imovelId);
}

const cacheLeituras = new Map();

function leiturasDe(imovelId, desde, ate) {
  const chave = `${imovelId}|${desde.getTime()}|${ate.getTime()}|${ocupado(imovelId)}`;
  if (!cacheLeituras.has(chave)) {
    if (cacheLeituras.size > 200) cacheLeituras.clear();
    cacheLeituras.set(chave, gerarLeituras(imovelId, { inicio: desde, fim: ate, ocupado: ocupado(imovelId) }));
  }
  return cacheLeituras.get(chave);
}

export const fonteDemo = {
  modo: "demo",

  reiniciar() {
    estado = estadoInicial();
    cacheLeituras.clear();
  },

  async perfil(uid) {
    return espera(estado.usuarios.find((u) => u.uid === uid) ?? null);
  },

  async leiturasImovel(_condominioId, imovelId, desde, ate) {
    return leiturasDe(imovelId, desde, ate);
  },

  async condominio(_condominioId, desde, ate) {
    const imoveis = IMOVEIS.map((id) => ({
      id,
      moradores: estado.usuarios.filter((u) => u.imovel === id).map((u) => u.uid),
      leituras: leiturasDe(id, desde, ate),
    }));
    return { id: CONDOMINIO_DEMO.id, nome: CONDOMINIO_DEMO.nome, imoveis };
  },

  async usuarios() {
    return espera(estado.usuarios);
  },

  async alterarCargo(uid, cargo) {
    estado.usuarios = estado.usuarios.map((u) => (u.uid === uid ? { ...u, cargo } : u));
    return espera(null);
  },

  async excluirMorador(usuario) {
    estado.usuarios = estado.usuarios.filter((u) => u.uid !== usuario.uid);
    return espera(null);
  },

  async atualizarNome(uid, nome) {
    estado.usuarios = estado.usuarios.map((u) => (u.uid === uid ? { ...u, nome } : u));
    return espera(null);
  },
};
