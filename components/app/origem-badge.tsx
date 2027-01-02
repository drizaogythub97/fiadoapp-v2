import Image from "next/image";

import type { VendaOrigem } from "@/lib/types/fiado";

/**
 * Marca visual (sem link) de que a venda a prazo foi lançada no caixa do
 * Gaveta (F6, Fase 1). Cor VERDE + logo do Gaveta — as badges de referência
 * usam a cor/marca do OUTRO app, criando o contraste de integração (o
 * FiadoApp é coral; o Gaveta, verde). Só aparece quando origem === "gaveta".
 */
export function VendaOrigemBadge({
  origem,
  className,
  curto = false,
}: {
  origem: VendaOrigem;
  className?: string;
  /** Modo Moderno: etiqueta branca e curta ("Gaveta"), como no protótipo. */
  curto?: boolean;
}) {
  if (origem !== "gaveta") return null;
  if (curto) {
    return (
      <span
        className={`bg-card text-foreground ring-input inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.78125rem] leading-5 font-semibold whitespace-nowrap ring-1 ring-inset ${className ?? ""}`}
        aria-label="Registrada no Gaveta"
      >
        <span className="inline-flex size-3.5 items-center justify-center rounded-[3px] bg-white p-px">
          <Image src="/gaveta-logo.png" alt="" width={14} height={14} className="size-full object-contain" />
        </span>
        Gaveta
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300 ${className ?? ""}`}
    >
      <span className="inline-flex size-4 items-center justify-center rounded-[3px] bg-white p-px">
        <Image
          src="/gaveta-logo.png"
          alt=""
          width={16}
          height={16}
          className="size-full object-contain"
        />
      </span>
      Registrada no Gaveta
    </span>
  );
}
