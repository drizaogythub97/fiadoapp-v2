import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 disabled:bg-input/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 w-full min-w-0 rounded-lg border bg-transparent px-2.5 py-2 text-base transition-colors outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3 md:text-sm",
        // Modo Moderno: no desenho do protótipo (raio de 12 px, fundo do cartão, letra de 16 px).
        "moderno:rounded-[0.75rem] moderno:bg-card moderno:dark:bg-card moderno:px-3.5 moderno:py-3 moderno:text-base moderno:md:text-base",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
