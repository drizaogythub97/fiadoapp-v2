import { CheckCircle2, Clock, MessageCircle } from "lucide-react";
import Link from "next/link";

import { m as estilo } from "@/components/app/moderno/estilos";
import { Avatar, Cabecalho, Vazio } from "@/components/app/moderno/pecas";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatTelefone, hojeISO } from "@/lib/format";
import type { ClienteResumo, Venda } from "@/lib/types/fiado";
import { getUiModeFromCookie } from "@/lib/ui-mode/cookie";
import { cn } from "@/lib/utils";
import { diasDeAtraso, linkCobrancaWhatsApp } from "@/lib/whatsapp";

export const metadata = { title: "Inadimplentes" };

type VendaVencida = Pick<
  Venda,
  "id" | "valor_total" | "valor_pago" | "data_vencimento"
> & {
  fiado_clientes: ClienteResumo | null;
};

type Inadimplente = {
  cliente: ClienteResumo;
  vendasVencidas: number;
  totalDevido: number;
  diasAtraso: number;
};

export default async function InadimplentesPage() {
  const hoje = hojeISO();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fiado_vendas")
    .select(
      "id, valor_total, valor_pago, data_vencimento, fiado_clientes(id, nome, sobrenome, referencia, telefone)",
    )
    .neq("status", "PAGA")
    .lt("data_vencimento", hoje)
    .limit(1000);

  const vendas = (data ?? []) as unknown as VendaVencida[];

  // Agrega por cliente (como o v1), mas o devido é o RESTANTE da venda —
  // correção do modelo v2: pagamento parcial abate do valor exibido.
  const porCliente = new Map<string, Inadimplente>();
  for (const v of vendas) {
    if (!v.fiado_clientes) continue;
    const atual = porCliente.get(v.fiado_clientes.id) ?? {
      cliente: v.fiado_clientes,
      vendasVencidas: 0,
      totalDevido: 0,
      diasAtraso: 0,
    };
    atual.vendasVencidas += 1;
    atual.totalDevido += v.valor_total - v.valor_pago;
    atual.diasAtraso = Math.max(
      atual.diasAtraso,
      diasDeAtraso(v.data_vencimento, hoje),
    );
    porCliente.set(v.fiado_clientes.id, atual);
  }
  const inadimplentes = Array.from(porCliente.values()).sort(
    (a, b) => b.diasAtraso - a.diasAtraso,
  );
  const totalGeral = inadimplentes.reduce((s, i) => s + i.totalDevido, 0);

  // Moderno: "Atrasos" do protótipo, numa lista só com o Cobrar em cada linha.
  if ((await getUiModeFromCookie()) === "moderno") {
    return (
      <section className="flex flex-col gap-3.5">
        <Cabecalho
          titulo="Inadimplentes"
          sub={
            inadimplentes.length === 0
              ? "Ninguém com pagamento atrasado."
              : `${inadimplentes.length} ${inadimplentes.length === 1 ? "cliente com pagamento atrasado" : "clientes com pagamento atrasado"} · ${formatBRL(totalGeral)} devidos`
          }
        />
        {error ? (
          <p role="alert" className="text-destructive text-base">
            Não foi possível carregar os inadimplentes. Tente recarregar a página.
          </p>
        ) : inadimplentes.length === 0 ? (
          <div className={estilo.bloco}>
            <Vazio Icone={CheckCircle2}>
              <p className="text-foreground font-semibold">Nenhuma inadimplência encontrada!</p>
              <p>Todos os clientes estão em dia.</p>
            </Vazio>
          </div>
        ) : (
          <ul className={estilo.lista}>
            {inadimplentes.map(({ cliente, vendasVencidas, totalDevido, diasAtraso }) => {
              const nome = cliente.sobrenome ? `${cliente.nome} ${cliente.sobrenome}` : cliente.nome;
              const whatsapp = linkCobrancaWhatsApp({
                nome: cliente.nome,
                telefone: cliente.telefone,
                valorEmAberto: totalDevido,
                diasAtraso,
              });
              return (
                <li key={cliente.id} className="flex items-center gap-3 py-2.5 pr-3 pl-4">
                  <Link href={`/clientes/${cliente.id}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                    <Avatar nome={nome} />
                    <span className="flex min-w-0 flex-col">
                      <span className={estilo.itemTitulo}>{nome}</span>
                      <span className={estilo.itemSub}>
                        {[cliente.referencia, `${diasAtraso} ${diasAtraso === 1 ? "dia" : "dias"} de atraso`, vendasVencidas > 1 ? `${vendasVencidas} vendas vencidas` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </Link>
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className={cn(estilo.valor, "text-tom-perigo")}>{formatBRL(totalDevido)}</span>
                    {whatsapp ? (
                      <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={cn(estilo.botao, "px-3")}>
                        <MessageCircle aria-hidden="true" />
                        Cobrar
                      </a>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  return (
    <section className="minimal:max-sm:gap-4 flex flex-col gap-6">
      <header>
        <h1 className="minimal:max-sm:text-xl text-3xl font-bold tracking-tight">
          Inadimplentes
        </h1>
        <p className="minimal:max-sm:text-sm text-muted-foreground mt-1 text-lg">
          Clientes com vendas vencidas e ainda em aberto.
        </p>
      </header>

      {error ? (
        <p role="alert" className="text-destructive text-base">
          Não foi possível carregar os inadimplentes. Tente recarregar a página.
        </p>
      ) : inadimplentes.length === 0 ? (
        <div className="bg-muted/40 flex flex-col items-center gap-3 rounded-xl p-10 text-center">
          <CheckCircle2
            aria-hidden="true"
            className="size-10 text-emerald-600 dark:text-emerald-400"
          />
          <p className="text-lg font-medium">
            Nenhuma inadimplência encontrada!
          </p>
          <p className="minimal:max-sm:text-sm text-muted-foreground text-base">
            Todos os clientes estão em dia.
          </p>
        </div>
      ) : (
        <>
          <p className="bg-destructive/10 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-lg font-semibold">
            <span>
              ⚠️{" "}
              {inadimplentes.length === 1
                ? "1 cliente inadimplente"
                : `${inadimplentes.length} clientes inadimplentes`}
            </span>
            <span className="text-destructive">{formatBRL(totalGeral)}</span>
          </p>

          <ul className="flex flex-col gap-3">
            {inadimplentes.map(
              ({ cliente, vendasVencidas, totalDevido, diasAtraso }) => {
                const nome = cliente.sobrenome
                  ? `${cliente.nome} ${cliente.sobrenome}`
                  : cliente.nome;
                const whatsapp = linkCobrancaWhatsApp({
                  nome: cliente.nome,
                  telefone: cliente.telefone,
                  valorEmAberto: totalDevido,
                  diasAtraso,
                });
                return (
                  <li
                    key={cliente.id}
                    className="minimal:max-sm:p-3 ring-foreground/10 bg-card flex flex-col gap-3 rounded-xl p-4 ring-1"
                  >
                    {/* Mobile: coluna única alinhada à esquerda (o wrap
                        deixava o valor "solto" no meio). Desktop: valor à
                        direita, como antes. */}
                    <Link
                      href={`/clientes/${cliente.id}`}
                      className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
                    >
                      <span className="flex flex-col gap-0.5">
                        <span className="text-foreground hover:text-primary text-xl font-semibold underline-offset-4 hover:underline">
                          {nome}
                          {cliente.referencia ? (
                            <span className="text-muted-foreground ml-2 text-base font-normal">
                              ({cliente.referencia})
                            </span>
                          ) : null}
                        </span>
                        <span className="minimal:max-sm:text-sm text-muted-foreground text-base">
                          {vendasVencidas === 1
                            ? "1 venda vencida"
                            : `${vendasVencidas} vendas vencidas`}
                          {cliente.telefone
                            ? ` · ${formatTelefone(cliente.telefone)}`
                            : ""}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end sm:gap-1">
                        <span className="text-destructive text-lg font-bold">
                          {formatBRL(totalDevido)}
                        </span>
                        <span className="bg-destructive/10 text-destructive inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium">
                          <Clock aria-hidden="true" className="size-4" />
                          {diasAtraso === 1
                            ? "1 dia em atraso"
                            : `${diasAtraso} dias em atraso`}
                        </span>
                      </span>
                    </Link>
                    {whatsapp ? (
                      <a
                        href={whatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "minimal:max-sm:h-10 minimal:max-sm:px-3 minimal:max-sm:text-sm h-12 self-start px-5 text-base",
                        )}
                      >
                        <MessageCircle aria-hidden="true" className="size-5" />
                        Cobrar pelo WhatsApp
                      </a>
                    ) : null}
                  </li>
                );
              },
            )}
          </ul>
        </>
      )}
    </section>
  );
}
