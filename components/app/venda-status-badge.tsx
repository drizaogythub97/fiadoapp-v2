import type { VendaStatus } from "@/lib/types/fiado";
import { cn } from "@/lib/utils";

// No Moderno a mesma situação vira etiqueta do protótipo (tom no texto, no
// fundo e na linha); as classes `moderno:` não valem nos outros modos.
const ESTILOS: Record<VendaStatus, { rotulo: string; classe: string }> = {
  ATIVA: {
    rotulo: "● Ativa",
    classe:
      "bg-primary/10 text-primary dark:bg-primary/15 moderno:bg-tom-info-fundo moderno:text-tom-info moderno:ring-tom-info-linha moderno:dark:bg-tom-info-fundo",
  },
  PARCIAL: {
    rotulo: "◐ Parcial",
    classe:
      "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300 moderno:bg-tom-aviso-fundo moderno:text-tom-aviso moderno:ring-tom-aviso-linha moderno:dark:bg-tom-aviso-fundo moderno:dark:text-tom-aviso",
  },
  PAGA: {
    rotulo: "✓ Paga",
    classe:
      "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300 moderno:bg-tom-ok-fundo moderno:text-tom-ok moderno:ring-tom-ok-linha moderno:dark:bg-tom-ok-fundo moderno:dark:text-tom-ok",
  },
};

export function VendaStatusBadge({
  status,
  className,
}: {
  status: VendaStatus;
  className?: string;
}) {
  const { rotulo, classe } = ESTILOS[status];
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap",
        "moderno:rounded-md moderno:px-2 moderno:py-0.5 moderno:text-[0.78125rem] moderno:font-semibold moderno:ring-1 moderno:ring-inset",
        classe,
        className,
      )}
    >
      {rotulo}
    </span>
  );
}
