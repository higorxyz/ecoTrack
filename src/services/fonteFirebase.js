// Fonte de dados real: Firebase Authentication + Cloud Firestore.
//
// Estrutura usada (compatível com os dados criados na versão de 2024):
//   condominios/{condominioId}                      { nome }
//   condominios/{condominioId}/imoveis/{imovelId}   { moradores: [uid] }
//   condominios/{c}/imoveis/{i}/consumo/{leitura}   { dataLetura, potenciaW, tensaoV, correnteA, idSensor }
//   usuarios/{uid}                                  { nome, email, condominio, imovel, cargo, ... }

import { carregarFirebase } from "./firebase.js";
import { normalizarLeituras } from "../lib/metricas.js";

/** Limite de leituras por imóvel: 30 dias a cada 15 min, com folga. */
const LIMITE_LEITURAS = 3500;

async function nomeDoCondominio(fs, db, condominioId) {
  const snap = await fs.getDoc(fs.doc(db, "condominios", condominioId));
  return snap.exists() ? snap.data().nome ?? condominioId : condominioId;
}

async function lerLeituras(fs, db, condominioId, imovelId, desde, ate) {
  const ref = fs.collection(db, "condominios", condominioId, "imoveis", imovelId, "consumo");
  // Leituras antigas gravavam a data como texto ISO e as novas como Timestamp;
  // o Firestore não compara tipos diferentes num filtro, então o recorte é feito aqui.
  const snap = await fs.getDocs(fs.query(ref, fs.orderBy("dataLetura", "desc"), fs.limit(LIMITE_LEITURAS)));
  return normalizarLeituras(snap.docs.map((d) => d.data())).filter((l) => l.data >= desde && l.data <= ate);
}

export const fonteFirebase = {
  modo: "firebase",

  // ---- autenticação ----

  async observarSessao(callback) {
    const { auth, authSdk } = await carregarFirebase();
    return authSdk.onAuthStateChanged(auth, callback);
  },

  async entrar(email, senha) {
    const { auth, authSdk } = await carregarFirebase();
    await authSdk.signInWithEmailAndPassword(auth, email, senha);
  },

  async cadastrar({ nome, email, senha, dataNascimento, condominio, imovel }) {
    const { auth, authSdk, db, fs } = await carregarFirebase();
    const { user } = await authSdk.createUserWithEmailAndPassword(auth, email, senha);
    await fs.setDoc(fs.doc(db, "usuarios", user.uid), {
      nome,
      email,
      condominio,
      imovel,
      cargo: "morador",
      dataNascimento,
      dataCriacao: new Date().toISOString(),
    });
    try {
      await fs.updateDoc(fs.doc(db, "condominios", condominio, "imoveis", imovel), {
        moradores: fs.arrayUnion(user.uid),
      });
    } catch (erro) {
      // O perfil em usuarios/{uid} é o que vale; a lista do imóvel é só um atalho.
      console.warn("Não foi possível vincular o morador ao imóvel:", erro);
    }
  },

  async recuperarSenha(email) {
    const { auth, authSdk } = await carregarFirebase();
    await authSdk.sendPasswordResetEmail(auth, email);
  },

  async sair() {
    const { auth, authSdk } = await carregarFirebase();
    await authSdk.signOut(auth);
  },

  // ---- cadastro ----

  async listarCondominios() {
    const { db, fs } = await carregarFirebase();
    const snap = await fs.getDocs(fs.collection(db, "condominios"));
    return snap.docs
      .map((d) => ({ id: d.id, nome: d.data().nome ?? d.id }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  },

  async listarImoveis(condominioId) {
    const { db, fs } = await carregarFirebase();
    const snap = await fs.getDocs(fs.collection(db, "condominios", condominioId, "imoveis"));
    return snap.docs.map((d) => d.id).sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
  },

  // ---- dados ----

  async perfil(uid) {
    const { db, fs } = await carregarFirebase();
    const snap = await fs.getDoc(fs.doc(db, "usuarios", uid));
    if (!snap.exists()) return null;
    const dados = snap.data();
    return {
      uid,
      ...dados,
      cargo: dados.cargo ?? "morador",
      condominioNome: await nomeDoCondominio(fs, db, dados.condominio),
    };
  },

  async leiturasImovel(condominioId, imovelId, desde, ate) {
    const { db, fs } = await carregarFirebase();
    return lerLeituras(fs, db, condominioId, imovelId, desde, ate);
  },

  async condominio(condominioId, desde, ate) {
    const { db, fs } = await carregarFirebase();
    const [nome, snap] = await Promise.all([
      nomeDoCondominio(fs, db, condominioId),
      fs.getDocs(fs.collection(db, "condominios", condominioId, "imoveis")),
    ]);
    const imoveis = await Promise.all(
      snap.docs.map(async (d) => ({
        id: d.id,
        moradores: d.data().moradores ?? (d.data().moradorId ? [d.data().moradorId] : []),
        leituras: await lerLeituras(fs, db, condominioId, d.id, desde, ate),
      })),
    );
    imoveis.sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
    return { id: condominioId, nome, imoveis };
  },

  async usuarios(condominioId) {
    const { db, fs } = await carregarFirebase();
    const snap = await fs.getDocs(fs.query(fs.collection(db, "usuarios"), fs.where("condominio", "==", condominioId)));
    return snap.docs
      .map((d) => ({ uid: d.id, ...d.data(), cargo: d.data().cargo ?? "morador" }))
      .sort((a, b) => (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR"));
  },

  async alterarCargo(uid, cargo) {
    const { db, fs } = await carregarFirebase();
    await fs.updateDoc(fs.doc(db, "usuarios", uid), { cargo });
  },

  /**
   * Remove o morador do condomínio: apaga o perfil e tira o uid da lista do imóvel.
   * As leituras de consumo pertencem ao imóvel e continuam lá.
   * A conta de login só pode ser apagada pelo Console do Firebase ou pelo Admin SDK.
   */
  async excluirMorador(usuario) {
    const { db, fs } = await carregarFirebase();
    const lote = fs.writeBatch(db);
    if (usuario.condominio && usuario.imovel) {
      lote.update(fs.doc(db, "condominios", usuario.condominio, "imoveis", usuario.imovel), {
        moradores: fs.arrayRemove(usuario.uid),
      });
    }
    lote.delete(fs.doc(db, "usuarios", usuario.uid));
    await lote.commit();
  },

  async atualizarNome(uid, nome) {
    const { db, fs } = await carregarFirebase();
    await fs.updateDoc(fs.doc(db, "usuarios", uid), { nome });
  },
};
