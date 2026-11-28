import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    // O SDK do Firestore sozinho passa de 500 kB; ele é carregado sob demanda,
    // fora do pacote inicial, então o aviso padrão não ajuda aqui.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ["firebase/app", "firebase/auth", "firebase/firestore"],
          graficos: ["chart.js", "react-chartjs-2"],
        },
      },
    },
  },
  test: {
    environment: "node",
  },
});
