import {
  BarChart3,
  ChevronRight,
  Clock,
  MessageCircle,
  Plus,
  Receipt,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { EcossistemaAnuncio } from "@/components/app/ecossistema-anuncio";
import { formatBRL, formatDataLonga, formatNomeMes, horaNaLoja } from "@/lib/format";
import {
  pagasEmAberto,
  plural,
  resumoDosClientes,
} from "@/lib/painel-moderno";
import type { ClienteComSaldo, ResumoDashboard } from "@/lib/types/fiado";
import { cn } from "@/lib/utils";

import { DashboardSearch } from "./dashboard-search";

const TILE = "bg-card ring-border flex flex-col gap-1 rounded-2xl p-4 ring-1";
const TILE_LINK = "hover:ring-input transition-shadow hover:shadow-sm";

/** Um número do painel: pergunta, valor e o contexto; o bloco inteiro é um link. */
function Numero({
  href,
  Icone,
  rotulo,
  valor,
  sub,
  tom,
  tomDoSub,
}: {
  href: string;
  Icone: typeof Wallet;
  rotulo: string;
  valor: string;
  sub: string;
  /** "perigo": o valor pede atenção (gente em atraso). */
  tom?: "perigo";
  /** "aviso": só o texto de apoio pede atenção (passou do limite). */
  tomDoSub?: "aviso";
}) {
  return (
    <li>
      <Link href={href} className={cn(TILE, TILE_LINK, "h-full")}>
        <span className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
          <Icone
            aria-hidden="true"
            className={cn("size-4 shrink-0", tom === "perigo" && "text-destructive")}
          />
          {rotulo}
        </span>
        <strong
          className={cn(
            "text-xl font-bold whitespace-nowrap tabular-nums sm:text-2xl",
            tom === "perigo" ? "text-destructive" : "text-foreground",
          )}
        >
          {valor}
        </strong>
        <span
          className={cn(
            "mt-auto pt-1 text-sm",
            tomDoSub === "aviso" ? "text-warning font-medium" : "text-muted-foreground",
          )}
        >
          {sub}
        </span>
      </Link>
    </li>
  );
}

const ATALHOS = [
  { href: "/vendas/nova", rotulo: "Nova venda", Icone: Plus, destaque: true },
  { href: "/clientes/novo", rotulo: "Novo cliente", Icone: UserPlus },
  { href: "/inadimplentes", rotulo: "Cobrar atrasados", Icone: MessageCircle },
  { href: "/relatorios", rotulo: "Relatórios", Icone: BarChart3 },
];

const nomeDe = (c: Pick<ClienteComSaldo, "nome" | "sobrenome">) =>
  c.sobrenome ? `${c.nome} ${c.sobrenome}` : c.nome;

/**
 * Painel do modo Moderno (painel em blocos). Cada bloco responde a uma
 * pergunta — quem deve, quanto e até quando —, os blocos de uma fileira têm o
 * mesmo tamanho e a cor da marca só aparece no que é ação; atraso leva o
 * vermelho e limite estourado o laranja, como nas outras telas.
 */
/** "Bom dia", "Boa tarde" ou "Boa noite", pelo relógio da loja. */
function cumprimento(): string {
  const hora = horaNaLoja();
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

export function PainelModerno({
  resumo,
  clientes,
  vendasDoMes,
  hoje,
  saudacao,
  mostrarAnuncio,
}: {
  resumo: ResumoDashboard | null;
  clientes: ClienteComSaldo[];
  vendasDoMes: { valor_total: number | string; valor_pago: number | string }[];
  /** "aaaa-mm-dd" no fuso da loja. */
  hoje: string;
  saudacao: string;
  mostrarAnuncio: boolean;
}) {
  const doClientes = resumoDosClientes(clientes);
  const doMes = pagasEmAberto(vendasDoMes);
  const mes = formatNomeMes(hoje);
  const atrasados = resumo?.clientes_inadimplentes ?? doClientes.atrasados;

  return (
    <section className="flex flex-col gap-4 lg:gap-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight lg:text-[2rem]">
          {cumprimento()}
          {saudacao ? `, ${saudacao}` : ""}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm lg:text-base">
          {formatDataLonga()} · quem deve, quanto e até quando
        </p>
      </header>

      {/* Busca antes dos números (pedido do dono, 2026-07-11): achar o
          cliente é a ação nº 1 do dia a dia. */}
      <div className={TILE}>
        <DashboardSearch
          clientes={clientes.map((c) => ({
            id: c.id,
            nome: c.nome,
            sobrenome: c.sobrenome,
            referencia: c.referencia,
          }))}
        />
      </div>

      <ul
        aria-label="Números do fiado"
        className="grid auto-rows-fr grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <Numero
          href="/relatorios"
          Icone={Wallet}
          rotulo="A receber"
          valor={resumo ? formatBRL(resumo.a_receber) : "—"}
          sub={
            doClientes.devendo
              ? `de ${plural(doClientes.devendo, "cliente", "clientes")}`
              : "ninguém devendo"
          }
        />
        <Numero
          href="/vendas"
          Icone={Receipt}
          rotulo="Vendas ativas"
          valor={resumo ? String(resumo.vendas_ativas) : "—"}
          sub={resumo?.vendas_ativas ? "ainda não pagas" : "nenhuma em aberto"}
        />
        <Numero
          href="/inadimplentes"
          Icone={Clock}
          rotulo="Inadimplentes"
          valor={resumo ? String(atrasados) : "—"}
          sub={
            atrasados
              ? `${formatBRL(doClientes.devidoEmAtraso)} em atraso`
              : "todos em dia"
          }
          tom={atrasados ? "perigo" : undefined}
        />
        <Numero
          href="/clientes"
          Icone={Users}
          rotulo="Clientes"
          valor={resumo ? String(resumo.total_clientes) : "—"}
          sub={
            doClientes.acimaDoLimite
              ? `${plural(doClientes.acimaDoLimite, "passou", "passaram")} do limite`
              : "cadastrados"
          }
          tomDoSub={doClientes.acimaDoLimite ? "aviso" : undefined}
        />
      </ul>

      <div className="grid gap-3 lg:grid-cols-2">
        <Link href="/analytics" className={cn(TILE, TILE_LINK)}>
          <span className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
            <TrendingUp aria-hidden="true" className="size-4" />
            Pagas e em aberto · {mes}
          </span>
          {doMes.vendido ? (
            <>
              <strong className="text-2xl font-bold tabular-nums">
                {formatBRL(doMes.emAberto)}
              </strong>
              <span className="text-muted-foreground text-sm">
                em aberto das vendas de {mes}
              </span>
              <span
                aria-hidden="true"
                className="mt-3 flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-[var(--dado-vazio)]"
              >
                {doMes.emAberto > 0 ? (
                  <span
                    className="pilha-cresce bg-[var(--dado-forte)] rounded-l-full"
                    style={{ flex: `${doMes.emAberto} 1 0` }}
                  />
                ) : null}
                {doMes.pago > 0 ? (
                  <span
                    className="pilha-cresce bg-[var(--dado-neutro)] rounded-r-full"
                    style={{ flex: `${doMes.pago} 1 0` }}
                  />
                ) : null}
              </span>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                <li className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-[3px] bg-[var(--dado-forte)]"
                  />
                  <span className="flex-1">Em aberto · {doMes.pctEmAberto}%</span>
                  <strong className="tabular-nums">{formatBRL(doMes.emAberto)}</strong>
                </li>
                <li className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-[3px] bg-[var(--dado-neutro)]"
                  />
                  <span className="flex-1">Pago · {doMes.pctPago}%</span>
                  <strong className="tabular-nums">{formatBRL(doMes.pago)}</strong>
                </li>
              </ul>
              <span className="text-muted-foreground border-border mt-2 border-t pt-2 text-sm">
                Vendido em {mes}:{" "}
                <strong className="text-foreground tabular-nums">
                  {formatBRL(doMes.vendido)}
                </strong>
              </span>
            </>
          ) : (
            <span className="text-muted-foreground mt-1 text-sm">
              Nenhuma venda em {mes} ainda. As vendas do mês aparecem aqui.
            </span>
          )}
        </Link>

        <div className={TILE}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
              <Users aria-hidden="true" className="size-4" />
              Maiores saldos
            </span>
            <Link
              href="/clientes"
              className="text-primary -my-2.5 inline-flex min-h-11 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
            >
              Ver clientes
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          {doClientes.maiores.length ? (
            <ul aria-label="Maiores saldos" className="divide-border -mx-2 mt-1 divide-y">
              {doClientes.maiores.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/clientes/${c.id}`}
                    className="hover:bg-muted flex min-h-12 items-center gap-3 rounded-lg px-2 py-2"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{nomeDe(c)}</span>
                      {c.inadimplente || c.referencia ? (
                        <span
                          className={cn(
                            "truncate text-sm",
                            c.inadimplente
                              ? "text-destructive font-medium"
                              : "text-muted-foreground",
                          )}
                        >
                          {c.inadimplente ? "em atraso" : c.referencia}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatBRL(c.saldo_devedor)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground mt-1 text-sm">
              Ninguém devendo agora.
            </p>
          )}
        </div>
      </div>

      <section aria-labelledby="atalhos-titulo" className="flex flex-col gap-3">
        <h2 id="atalhos-titulo" className="text-lg font-semibold">
          Atalhos rápidos
        </h2>
        <ul className="grid auto-rows-fr grid-cols-4 gap-2 lg:gap-3">
          {ATALHOS.map(({ href, rotulo, Icone, destaque }) => (
            <li key={href}>
              <Link
                href={href}
                // Celular: ícone em cima do nome, centrado; computador: em linha.
                className={cn(
                  "flex h-full min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-[0.875rem] px-1.5 py-2.5 text-center text-[0.8125rem] leading-tight font-semibold transition-colors lg:min-h-[3.75rem] lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-left lg:text-[0.90625rem]",
                  destaque
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-card ring-border hover:bg-muted ring-1",
                )}
              >
                <Icone
                  aria-hidden="true"
                  className={cn("size-6 shrink-0", destaque ? undefined : "text-primary")}
                />
                {rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Anúncio único do ecossistema (F6): some para sempre ao dispensar. */}
      {mostrarAnuncio ? <EcossistemaAnuncio /> : null}
    </section>
  );
}
