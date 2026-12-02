import { GraduationCap } from "lucide-react";

export function AcademicBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      aria-label="University educational project notice"
      className={`flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 text-center text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-200 ${
        compact ? "py-1.5 text-[11px]" : "py-2 text-xs"
      }`}
    >
      <GraduationCap size={compact ? 14 : 15} className="shrink-0" />
      <span>
        <strong>University Project:</strong> This application is developed
        strictly for educational and academic demonstration purposes only.
      </span>
    </div>
  );
}
