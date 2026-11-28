import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import { Chart, Line } from "react-chartjs-2";
import { fmtDiaCurto, fmtDiaSemana, fmtHora, fmtKWh, fmtW } from "../lib/formatar.js";

ChartJS.register(BarController, BarElement, CategoryScale, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip);

ChartJS.defaults.font.family = '"Figtree Variable", system-ui, sans-serif';
ChartJS.defaults.font.size = 12;
ChartJS.defaults.color = "#4A635B";

const COR = {
  folha: "#1E9A5C",
  folhaClara: "#2BB673",
  ceu: "#2FAFE0",
  lilas: "#8E4FC2",
  grade: "#E7EEEB",
  fraca: "#A9B8B3",
};

const tooltipBase = {
  backgroundColor: "#12332B",
  titleFont: { weight: "600" },
  padding: 10,
  cornerRadius: 8,
  displayColors: false,
};

function preenchimentoVertical({ chart }) {
  const { ctx, chartArea } = chart;
  if (!chartArea) return "transparent";
  const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  g.addColorStop(0, "rgba(43, 182, 115, 0.32)");
  g.addColorStop(1, "rgba(47, 175, 224, 0.02)");
  return g;
}

function tracoHorizontal({ chart }) {
  const { ctx, chartArea } = chart;
  if (!chartArea) return COR.folha;
  const g = ctx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
  g.addColorStop(0, COR.folha);
  g.addColorStop(1, COR.ceu);
  return g;
}

const minutoDoDia = (d) => d.getHours() * 60 + d.getMinutes();
const rotuloMinuto = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}h`;

/** Potência ao longo do dia de hoje, com o dia anterior por baixo para comparar. */
export function GraficoCurvaDia({ hoje, ontem, descricao }) {
  const dados = {
    datasets: [
      {
        label: "Hoje",
        data: hoje.map((l) => ({ x: minutoDoDia(l.data), y: l.potenciaW, data: l.data })),
        borderColor: tracoHorizontal,
        backgroundColor: preenchimentoVertical,
        borderWidth: 2.25,
        fill: "origin",
        tension: 0.35,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: COR.folha,
      },
      {
        label: "Ontem",
        data: ontem.map((l) => ({ x: minutoDoDia(l.data), y: l.potenciaW, data: l.data })),
        borderColor: COR.fraca,
        borderDash: [4, 4],
        borderWidth: 1.5,
        fill: false,
        tension: 0.35,
        pointRadius: 0,
        pointHoverRadius: 3,
      },
    ],
  };

  const opcoes = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    interaction: { mode: "nearest", axis: "x", intersect: false },
    scales: {
      x: {
        type: "linear",
        min: 0,
        max: 1440,
        ticks: { stepSize: 180, callback: rotuloMinuto },
        grid: { display: false },
        border: { color: COR.grade },
      },
      y: {
        beginAtZero: true,
        ticks: { callback: (v) => fmtW(v), maxTicksLimit: 5 },
        grid: { color: COR.grade },
        border: { display: false },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...tooltipBase,
        callbacks: {
          title: (itens) => `${itens[0].dataset.label}, ${fmtHora(itens[0].raw.data)}`,
          label: (item) => fmtW(item.raw.y),
        },
      },
    },
  };

  return (
    <div className="relative h-64 sm:h-72">
      <Line data={dados} options={opcoes} role="img" aria-label={descricao} />
    </div>
  );
}

/** Consumo diário em barras, com uma linha de referência (média do condomínio). */
export function GraficoDias({ dias, referencia, rotuloReferencia, rotuloBarras = "Consumo", descricao, altura = "relative h-64 sm:h-72" }) {
  const ultimo = dias.length - 1;
  const poucos = dias.length <= 7;
  const rotulos = dias.map((d) => (poucos ? fmtDiaSemana(d.dia) : fmtDiaCurto(d.dia)));

  const datasets = [
    {
      type: "bar",
      label: rotuloBarras,
      data: dias.map((d) => d.kWh),
      backgroundColor: dias.map((_, i) => (i === ultimo ? COR.ceu : COR.folhaClara)),
      hoverBackgroundColor: dias.map((_, i) => (i === ultimo ? "#1B8FBF" : COR.folha)),
      borderRadius: 6,
      maxBarThickness: 36,
      order: 2,
    },
  ];
  if (referencia) {
    datasets.push({
      type: "line",
      label: rotuloReferencia,
      data: referencia,
      borderColor: COR.lilas,
      borderWidth: 2,
      borderDash: [6, 4],
      pointRadius: 0,
      pointHoverRadius: 3,
      tension: 0.3,
      order: 1,
    });
  }

  const opcoes = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    interaction: { mode: "index", intersect: false },
    scales: {
      x: {
        grid: { display: false },
        border: { color: COR.grade },
        ticks: { maxRotation: 0, autoSkipPadding: 12 },
      },
      y: {
        beginAtZero: true,
        ticks: { callback: (v) => `${v} kWh`, maxTicksLimit: 5 },
        grid: { color: COR.grade },
        border: { display: false },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...tooltipBase,
        displayColors: true,
        boxPadding: 4,
        callbacks: {
          title: (itens) => {
            const d = dias[itens[0].dataIndex].dia;
            return `${fmtDiaSemana(d)}, ${fmtDiaCurto(d)}${itens[0].dataIndex === ultimo ? " (até agora)" : ""}`;
          },
          label: (item) => `${item.dataset.label}: ${fmtKWh(item.raw)}`,
        },
      },
    },
  };

  return (
    <div className={altura}>
      <Chart type="bar" data={{ labels: rotulos, datasets }} options={opcoes} role="img" aria-label={descricao} />
    </div>
  );
}

export function LegendaGrafico({ itens }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-tinta-suave">
      {itens.map((item) => (
        <li key={item.rotulo} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-block ${item.tracejado ? "h-0 w-5 border-t-2 border-dashed" : "h-2.5 w-2.5 rounded-sm"}`}
            style={item.tracejado ? { borderColor: item.cor } : { background: item.cor }}
          />
          {item.rotulo}
        </li>
      ))}
    </ul>
  );
}

export const CORES_GRAFICO = COR;
