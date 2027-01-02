"use client";

import { Plus, Receipt, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { m } from "@/components/app/moderno/estilos";
import { Cabecalho, Etiqueta, Vazio } from "@/components/app/moderno/pecas";
import { VendaOrigemBadge } from "@/components/app/origem-badge";
import { VendaStatusBadge } from "@/components/app/venda-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filtrarComParecidos, textoDoCliente } from "@/lib/busca";
import { formatBRL, formatDataBR } from "@/lib/format";
import type { VendaComCliente } from "@/lib/types/fiado";
import { cn } from "@/lib/utils";

type Filtro = "todas" | "abertas" | "pagas" | "atrasadas";
type Origem = "todas" | "fiadoapp" | "gaveta";

/** Chips do Moderno, na ordem do protótipo (as abertas primeiro). */
const FILTROS_MODERNO: { valor: Filtro; rotulo: string }[] = [
  { valor: "abertas", rotulo: "Em aberto" },
  { valor: "atrasadas", rotulo: "Atrasadas" },
  { valor: "pagas", rotulo: "Pagas" },
  { valor: "todas", rotulo: "Todas" },
];
const ORIGENS: { valor: Origem; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas as origens" },
  { valor: "fiadoapp", rotulo: "FiadoApp" },
  { valor: "gaveta", rotulo: "Gaveta" },
];

const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "abertas", rotulo: "Em aberto" },
  { valor: "pagas", rotulo: "Pagas" },
];

function nomeCliente(v: VendaComCliente): string {
  const c = v.fiado_clientes;
  if (!c) return "Cliente removido";
  return c.sobrenome ? `${c.nome} ${c.sobrenome}` : c.nome;
}

export function VendasClient({
  vendas,
  hoje,
  moderno = false,
}: {
  vendas: VendaComCliente[];
  hoje: string;
  /** Modo Moderno: cabeçalho com a contagem, chips de situação e de origem, lista num cartão só. */
  moderno?: boolean;
}) {
  const [busca, setBusca] = useState("");
  // O Moderno abre nas vendas em aberto, como o protótipo; os outros modos, em todas.
  const [filtro, setFiltro] = useState<Filtro>(moderno ? "abertas" : "todas");
  const [origem, setOrigem] = useState<Origem>("todas");

  const { itens: filtradas, aproximado } = useMemo(() => {
    let lista = vendas;
    if (filtro === "abertas") lista = lista.filter((v) => v.status !== "PAGA");
    if (filtro === "pagas") lista = lista.filter((v) => v.status === "PAGA");
    if (filtro === "atrasadas")
      lista = lista.filter(
        (v) => v.status !== "PAGA" && v.data_vencimento !== null && v.data_vencimento < hoje,
      );
    if (origem === "gaveta") lista = lista.filter((v) => v.origem === "gaveta");
    if (origem === "fiadoapp") lista = lista.filter((v) => v.origem !== "gaveta");
    // Cada palavra em qualquer lugar do nome, sobrenome ou referência; sem
    // nenhum igual, os parecidos por erro de digitação (`lib/busca.ts`).
    return filtrarComParecidos(lista, busca, (v) =>
      v.fiado_clientes ? textoDoCliente(v.fiado_clientes) : "",
    );
  }, [vendas, filtro, origem, busca, hoje]);

  if (moderno) {
    return (
      <section className="flex flex-col gap-3">
        <Cabecalho
          titulo="Vendas"
          sub={`${filtradas.length} ${filtradas.length === 1 ? "venda" : "vendas"} neste filtro`}
          acoes={
            <Link href="/vendas/nova" className={m.botaoPrincipal}>
              <Plus aria-hidden="true" />
              Nova venda
            </Link>
          }
        />
        <div className="ring-input bg-card focus-within:ring-primary flex min-h-12 items-center gap-2.5 rounded-[0.75rem] px-3.5 ring-1 ring-inset focus-within:ring-2">
          <Search aria-hidden="true" className="text-muted-foreground size-5 shrink-0" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Cliente ou referência"
            aria-label="Buscar venda pelo cliente"
            style={{ outline: "none" }}
            className="placeholder:text-muted-foreground h-12 min-w-0 flex-1 bg-transparent text-base"
          />
        </div>
        <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-1.5">
          {FILTROS_MODERNO.map(({ valor, rotulo }) => (
            <button
              key={valor}
              type="button"
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
              className={filtro === valor ? m.chipAtivo : m.chip}
            >
              {rotulo}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Filtrar por origem" className="flex flex-wrap gap-1.5">
          {ORIGENS.map(({ valor, rotulo }) => (
            <button
              key={valor}
              type="button"
              aria-pressed={origem === valor}
              onClick={() => setOrigem(valor)}
              className={origem === valor ? m.chipAtivo : m.chip}
            >
              {rotulo}
            </button>
          ))}
        </div>
        {aproximado && filtradas.length > 0 ? (
          <p aria-live="polite" className="text-muted-foreground text-sm">
            Nenhum cliente com “{busca.trim()}” escrito assim. Vendas de nome parecido:
          </p>
        ) : null}
        {filtradas.length === 0 ? (
          <div className={m.bloco}>
            <Vazio
              Icone={Receipt}
              acao={
                vendas.length === 0 ? (
                  <Link href="/vendas/nova" className={m.botaoPrincipal}>
                    Registrar venda
                  </Link>
                ) : null
              }
            >
              {vendas.length === 0
                ? "Nenhuma venda registrada ainda."
                : "Nenhuma venda encontrada com esses filtros."}
            </Vazio>
          </div>
        ) : (
          <ul className={m.lista}>
            {filtradas.map((v) => {
              const restante = v.valor_total - v.valor_pago;
              const vencida =
                v.status !== "PAGA" && v.data_vencimento !== null && v.data_vencimento < hoje;
              return (
                <li key={v.id}>
                  <Link href={`/vendas/${v.id}`} className={cn(m.item, m.itemAcao)}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={m.itemTitulo}>
                        {nomeCliente(v)}
                        {v.fiado_clientes?.referencia ? (
                          <span className="text-muted-foreground font-normal"> · {v.fiado_clientes.referencia}</span>
                        ) : null}
                      </span>
                      <span className={cn(m.itemSub, vencida ? "text-tom-perigo" : undefined)}>
                        compra {formatDataBR(v.data_compra)}
                        {v.status !== "PAGA" && v.data_vencimento
                          ? ` · ${vencida ? "venceu em" : "vence em"} ${formatDataBR(v.data_vencimento)}`
                          : ""}
                        {v.status === "PARCIAL" ? ` · de ${formatBRL(v.valor_total)}` : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={m.valor}>
                        {formatBRL(v.status === "PAGA" ? v.valor_total : restante)}
                      </span>
                      <span className="flex flex-wrap justify-end gap-1">
                        {v.status === "PAGA" ? (
                          <Etiqueta tom="ok">Paga</Etiqueta>
                        ) : vencida ? (
                          <Etiqueta tom="perigo">Atrasada</Etiqueta>
                        ) : v.status === "PARCIAL" ? (
                          <Etiqueta tom="aviso">Paga em parte</Etiqueta>
                        ) : (
                          <Etiqueta tom="info">Em aberto</Etiqueta>
                        )}
                        <VendaOrigemBadge origem={v.origem} curto />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="text-muted-foreground absolute top-1/2 left-4 size-5 -translate-y-1/2"
        />
        <Input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pelo nome do cliente…"
          aria-label="Buscar venda pelo cliente"
          className="minimal:max-sm:h-11 minimal:max-sm:pl-10 minimal:max-sm:text-sm h-13 pl-12 text-base"
        />
      </div>

      {/* mb-2 na legend: ela fica fora do layout flex do fieldset, então o
          gap não a afasta dos botões. */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-muted-foreground mb-2 text-sm font-medium">
          Filtrar por situação
        </legend>
        <div className="flex flex-wrap gap-2">
          {FILTROS.map(({ valor, rotulo }) => (
            <Button
              key={valor}
              type="button"
              variant={filtro === valor ? "default" : "outline"}
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
              className="minimal:max-sm:h-10 minimal:max-sm:px-3 minimal:max-sm:text-sm h-11 px-4 text-base"
            >
              {rotulo}
            </Button>
          ))}
        </div>
      </fieldset>

      <p aria-live="polite" className="minimal:max-sm:text-sm text-muted-foreground text-base">
        {filtradas.length === 0
          ? null
          : aproximado
            ? `Nenhum cliente com “${busca.trim()}” escrito assim. Vendas de nome parecido:`
            : filtradas.length === 1
              ? "1 venda encontrada"
              : `${filtradas.length} vendas encontradas`}
      </p>

      {filtradas.length === 0 ? (
        <div className="bg-muted/40 flex flex-col items-center gap-3 rounded-xl p-10 text-center">
          <Receipt
            aria-hidden="true"
            className="text-muted-foreground size-10"
          />
          <p className="text-lg font-medium">
            {vendas.length === 0
              ? "Nenhuma venda registrada ainda."
              : "Nenhuma venda encontrada com esses filtros."}
          </p>
          {vendas.length === 0 ? (
            <Link
              href="/vendas/nova"
              className={cn(
                buttonVariants(),
                "minimal:max-sm:h-11 minimal:max-sm:text-base mt-2 h-13 px-6 text-lg font-medium",
              )}
            >
              Registrar venda
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="minimal:max-sm:gap-2 flex flex-col gap-3">
          {filtradas.map((v) => {
            const restante = v.valor_total - v.valor_pago;
            const vencida =
              v.status !== "PAGA" &&
              v.data_vencimento !== null &&
              v.data_vencimento < hoje;
            return (
              <li key={v.id}>
                <Link
                  href={`/vendas/${v.id}`}
                  className="minimal:max-sm:p-3.5 minimal:max-sm:gap-1.5 ring-foreground/10 bg-card hover:ring-primary/40 flex flex-col gap-2 rounded-xl p-4 ring-1 transition-shadow"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="minimal:max-sm:text-base text-foreground text-lg font-semibold">
                      {nomeCliente(v)}
                      {v.fiado_clientes?.referencia ? (
                        <span className="minimal:max-sm:text-sm text-muted-foreground ml-2 text-base font-normal">
                          ({v.fiado_clientes.referencia})
                        </span>
                      ) : null}
                    </span>
                    <VendaStatusBadge status={v.status} />
                  </div>
                  <div className="minimal:max-sm:text-xs minimal:max-sm:gap-x-3 text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-base">
                    <span>Compra: {formatDataBR(v.data_compra)}</span>
                    {v.data_vencimento ? (
                      <span className={vencida ? "text-destructive" : ""}>
                        {vencida ? "Venceu em" : "Vence em"}{" "}
                        {formatDataBR(v.data_vencimento)}
                      </span>
                    ) : null}
                    <span className="text-foreground font-semibold">
                      {v.status === "PARCIAL"
                        ? `Faltam ${formatBRL(restante)} de ${formatBRL(v.valor_total)}`
                        : formatBRL(v.valor_total)}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
