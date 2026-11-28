// Configuração do Firebase lida das variáveis de ambiente (veja .env.example).
// O SDK só é carregado quando necessário, para que o modo demonstração
// não pague o peso do Firebase no primeiro carregamento.

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigurado = Boolean(config.apiKey && config.projectId);

let instancia;

export function carregarFirebase() {
  if (!firebaseConfigurado) {
    return Promise.reject(new Error("Firebase não configurado"));
  }
  instancia ??= Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore"),
  ]).then(([app, auth, firestore]) => {
    const firebaseApp = app.initializeApp(config);
    return {
      auth: auth.getAuth(firebaseApp),
      db: firestore.getFirestore(firebaseApp),
      authSdk: auth,
      fs: firestore,
    };
  });
  return instancia;
}
