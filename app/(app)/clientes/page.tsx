import { Plus } from "lucide-react";
import Link from "next/link";

import { m } from "@/components/app/moderno/estilos";
import { Cabecalho } from "@/components/app/moderno/pecas";
import { buttonVariants } from "@/components/ui/button";
import { formatBRL } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ClienteComSaldo } from "@/lib/types/fiado";
import { getUiModeFromCookie } from "@/lib/ui-mode/cookie";
import { cn } from "@/lib/utils";

import { ClientesClient } from "./clientes-client";

export const metadata = { title: "Clientes" };

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fiado_clientes_com_saldo");
  const clientes = (data ?? []) as ClienteComSaldo[];

  // Moderno: o cabeçalho diz quanto há a receber e de quantos clientes.
  if ((await getUiModeFromCookie()) === "moderno") {
    const devedores = clientes.filter((c) => c.saldo_devedor > 0);
    const aReceber = devedores.reduce((s, c) => s + c.saldo_devedor, 0);
    return (
      <section className="flex flex-col gap-3.5">
        <Cabecalho
          titulo="Clientes"
          sub={
            devedores.length === 0
              ? `${clientes.length} ${clientes.length === 1 ? "cliente" : "clientes"}, ninguém devendo`
              : `${formatBRL(aReceber)} a receber de ${devedores.length} ${devedores.length === 1 ? "cliente" : "clientes"}`
          }
          acoes={
            <Link href="/clientes/novo" className={m.botaoPrincipal}>
              <Plus aria-hidden="true" />
              Novo cliente
            </Link>
          }
        />
        {error ? (
          <p role="alert" className="text-destructive text-base">
            Não foi possível carregar os clientes. Tente recarregar a página.
          </p>
        ) : (
          <ClientesClient clientes={clientes} buscaInicial={q ?? ""} moderno />
        )}
      </section>
    );
  }

  return (
    <section className="minimal:max-sm:gap-4 flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="minimal:max-sm:text-xl text-3xl font-bold tracking-tight">
            Clientes
          </h1>
          <p className="minimal:max-sm:text-sm text-muted-foreground mt-1 text-lg">
            Busque, cadastre e acompanhe quem compra fiado.
          </p>
        </div>
        <Link
          href="/clientes/novo"
          className={cn(
            buttonVariants(),
            "minimal:max-sm:h-11 minimal:max-sm:text-base h-13 px-6 text-lg font-medium sm:self-start",
          )}
        >
          <Plus aria-hidden="true" className="size-5" />
          Novo cliente
        </Link>
      </header>

      {error ? (
        <p role="alert" className="text-destructive text-base">
          Não foi possível carregar os clientes. Tente recarregar a página.
        </p>
      ) : (
        <ClientesClient clientes={clientes} buscaInicial={q ?? ""} />
      )}
    </section>
  );
}
