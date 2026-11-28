/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta derivada do gradiente original do EcoTrack (verde → azul → lilás)
        folha: { 50: "#ECF8F1", 100: "#D3F0DF", 500: "#2BB673", 600: "#1E9A5C", 700: "#157A48", 800: "#0F5C36" },
        ceu: { 50: "#EAF6FC", 100: "#CDEAF7", 500: "#2FAFE0", 600: "#1B8FBF", 700: "#136F95" },
        lilas: { 100: "#F4E6FE", 300: "#E1B5FC", 600: "#8E4FC2" },
        tinta: { DEFAULT: "#12332B", suave: "#4A635B", fraca: "#7A8F88" },
        nevoa: "#F2F7F5",
        linha: "#DCE6E2",
        ambar: { 50: "#FDF5E1", 500: "#E0A100", 700: "#8A5F00" },
        alerta: { 50: "#FDECEC", 600: "#C23B3B", 700: "#9E2C2C" },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', "system-ui", "sans-serif"],
        sans: ['"Figtree Variable"', "system-ui", "sans-serif"],
      },
      backgroundImage: {
        marca: "linear-gradient(130deg, #44E74C 0%, #2FAFE0 63%, #E1B5FC 100%)",
      },
      boxShadow: {
        painel: "0 1px 2px rgba(18, 51, 43, 0.06), 0 8px 24px -12px rgba(18, 51, 43, 0.12)",
      },
    },
  },
  plugins: [],
};
