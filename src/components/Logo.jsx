import emblema from "../images/ecotrack-emblema.png";

export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <img src={emblema} alt="" width="32" height="32" className="h-8 w-8" />
      <span className="font-display text-xl font-bold tracking-tight text-folha-700">EcoTrack</span>
    </span>
  );
}
