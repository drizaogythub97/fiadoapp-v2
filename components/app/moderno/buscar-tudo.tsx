"use client";

import {
  BarChart3,
  Blocks,
  ChevronRight,
  Clock,
  FileText,
  Gauge,
  HandCoins,
  LayoutDashboard,
  MessageCircle,
  Plus,
  Receipt,
  Search,
  Settings,
  TrendingUp,
  UserPlus,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";

import {
  clientesParaBusca,
  type ClienteDaBusca,
} from "@/app/(app)/buscar-tudo/actions";
import { filtrarPorBusca, sugerirPorBusca, textoDoCliente } from "@/lib/busca";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

type Destino = {
  href: string;
  rotulo: string;
  Icone: LucideIcon;
  /** Outras palavras que levam a este destino ("cobrar", "quitar"...). */
  palavras: string;
};

const ACOES: Destino[] = [
  { href: "/vendas/nova", rotulo: "Anotar uma venda a prazo", Icone: Plus, palavras: "nova venda fiado anotar pendurar conta vender" },
  { href: "/clientes/novo", rotulo: "Cadastrar cliente", Icone: UserPlus, palavras: "novo cliente fregues freguesa pessoa" },
  { href: "/clientes", rotulo: "Receber um pagamento", Icone: HandCoins, palavras: "pagar quitar abater receber pagamento baixa" },
  { href: "/inadimplentes", rotulo: "Cobrar quem está atrasado", Icone: MessageCircle, palavras: "cobrar atrasados inadimplentes vencido whatsapp lembrete devedor" },
  { href: "/relatorios", rotulo: "Tirar um relatório", Icone: FileText, palavras: "relatorio exportar csv planilha imprimir extrato periodo" },
  { href: "/configuracoes/preferencias", rotulo: "Mudar o limite de crédito", Icone: Gauge, palavras: "limite credito padrao maximo" },
];

const TELAS: Destino[] = [
  { href: "/dashboard", rotulo: "Painel", Icone: LayoutDashboard, palavras: "inicio resumo receber" },
  { href: "/clientes", rotulo: "Clientes", Icone: Users, palavras: "fregueses lista devedores" },
  { href: "/vendas", rotulo: "Vendas", Icone: Receipt, palavras: "historico fiado vendas a prazo" },
  { href: "/inadimplentes", rotulo: "Inadimplentes", Icone: Clock, palavras: "atrasos atrasados vencidos" },
  { href: "/relatorios", rotulo: "Relatórios", Icone: BarChart3, palavras: "extrato periodo csv" },
  { href: "/analytics", rotulo: "Analytics", Icone: TrendingUp, palavras: "graficos analises faturamento maiores clientes" },
  { href: "/configuracoes/preferencias", rotulo: "Preferências", Icone: Settings, palavras: "tema modo escuro claro limite marca logo configuracoes" },
  { href: "/configuracoes/conta", rotulo: "Minha conta", Icone: UserRound, palavras: "senha email perfil excluir" },
  { href: "/ecossistema", rotulo: "Ecossistema", Icone: Blocks, palavras: "gaveta integracao atalho caixa" },
];

const textoDe = (d: Destino) => `${d.rotulo} ${d.palavras}`;
const nomeDe = (c: ClienteDaBusca) =>
  c.sobrenome ? `${c.nome} ${c.sobrenome}` : c.nome;

/**
 * "Buscar tudo" do modo Moderno: uma busca só acha cliente, ação e tela, com a
 * mesma regra das outras (sem acento, por pedaço do nome ou da referência, com
 * erro de digitação). Abre pela lupa do topo ou por Ctrl+K; Enter abre o
 * primeiro resultado. É um atalho a mais: as buscas de cada tela continuam.
 */
export function BuscarTudo() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [clientes, setClientes] = useState<ClienteDaBusca[] | null>(null);
  const [carregando, startTransition] = useTransition();
  const router = useRouter();
  const idTitulo = useId();

  // A lista vem a cada abertura (cliente novo aparece); enquanto isso, a
  // anterior continua valendo.
  function abrir() {
    setQ("");
    dialogo.current?.showModal();
    campo.current?.focus();
    startTransition(async () => {
      setClientes(await clientesParaBusca());
    });
  }

  const abrirPeloAtalho = useEffectEvent(abrir);
  useEffect(() => {
    function atalho(evento: KeyboardEvent) {
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "k") {
        evento.preventDefault();
        abrirPeloAtalho();
      }
    }
    document.addEventListener("keydown", atalho);
    return () => document.removeEventListener("keydown", atalho);
  }, []);

  function fechar() {
    dialogo.current?.close();
  }

  const termo = q.trim();
  const buscaCliente = termo.length >= 2;
  const achados = buscaCliente && clientes
    ? sugerirPorBusca(clientes, termo, textoDoCliente, 6)
    : [];
  // Os que batem exato; os outros entraram por parecença e a tela avisa.
  const exatos = new Set(
    buscaCliente && clientes
      ? filtrarPorBusca(clientes, termo, textoDoCliente).map((c) => c.id)
      : [],
  );
  const acoes = termo ? sugerirPorBusca(ACOES, termo, textoDe, 4) : ACOES.slice(0, 5);
  const telas = termo ? sugerirPorBusca(TELAS, termo, textoDe, 4) : [];
  const primeiro = achados[0]
    ? `/clientes/${achados[0].id}`
    : (acoes[0]?.href ?? telas[0]?.href);
  const nada =
    buscaCliente && clientes !== null && !achados.length && !acoes.length && !telas.length;

  const itemCls =
    "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-muted focus-visible:bg-muted";

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label="Buscar tudo"
        aria-keyshortcuts="Control+K"
        className="bg-card ring-input text-muted-foreground hover:text-foreground inline-flex size-11 shrink-0 items-center justify-center gap-3 rounded-lg ring-1 sm:w-64 sm:justify-start sm:px-3 lg:w-80"
      >
        <Search aria-hidden="true" className="size-5 shrink-0" />
        <span className="hidden flex-1 truncate text-sm sm:inline">
          Buscar cliente, ação ou tela
        </span>
        <kbd className="ring-input hidden rounded px-1.5 py-0.5 font-sans text-xs ring-1 sm:inline">
          Ctrl K
        </kbd>
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        onClick={(e) => {
          // Clique no fundo escurecido (fora da caixa) fecha.
          if (e.target === dialogo.current) fechar();
        }}
        className="bg-card text-foreground ring-border m-0 mx-auto mt-[8vh] w-[min(40rem,calc(100%-1.5rem))] max-w-none rounded-xl p-0 shadow-xl ring-1 backdrop:bg-black/50 max-sm:mt-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:rounded-none"
      >
        <div className="flex max-h-[80vh] flex-col max-sm:h-full max-sm:max-h-none">
          <h2 id={idTitulo} className="sr-only">
            Buscar tudo
          </h2>
          <div className="border-border flex items-center gap-2 border-b p-3">
            {/* O foco aparece na moldura do campo. O contorno global do app
                (`*:focus-visible`, fora das camadas do Tailwind) desenharia
                um segundo retângulo dentro dela: por isso o estilo direto. */}
            <div className="ring-input focus-within:ring-primary flex min-h-12 flex-1 items-center gap-2 rounded-lg px-3 ring-1 focus-within:ring-2">
              <Search aria-hidden="true" className="text-muted-foreground size-5 shrink-0" />
              <input
                ref={campo}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && primeiro) {
                    e.preventDefault();
                    fechar();
                    router.push(primeiro);
                  }
                }}
                placeholder="Nome, apelido, ação ou tela"
                aria-label="Buscar cliente, ação ou tela"
                autoComplete="off"
                enterKeyHint="go"
                style={{ outline: "none" }}
                className="min-w-0 flex-1 bg-transparent text-base"
              />
            </div>
            <button
              type="button"
              onClick={fechar}
              aria-label="Fechar a busca"
              className="hover:bg-muted inline-flex size-11 items-center justify-center rounded-lg"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2" aria-live="polite">
            {achados.length ? (
              <section className="mb-2">
                <h3 className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">
                  Clientes
                </h3>
                <ul>
                  {achados.map((c) => {
                    const detalhes = [
                      c.referencia,
                      exatos.has(c.id) ? null : "nome parecido",
                    ].filter(Boolean);
                    return (
                      <li key={c.id}>
                        <Link href={`/clientes/${c.id}`} onClick={fechar} className={itemCls}>
                          <UserRound aria-hidden="true" className="text-muted-foreground size-5 shrink-0" />
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate font-medium">{nomeDe(c)}</span>
                            {detalhes.length ? (
                              <span className="text-muted-foreground truncate text-sm">
                                {detalhes.join(" · ")}
                              </span>
                            ) : null}
                          </span>
                          {c.saldo > 0.004 ? (
                            <span className="flex flex-col items-end">
                              <span
                                className={cn(
                                  "font-semibold tabular-nums",
                                  c.atrasado && "text-destructive",
                                )}
                              >
                                {formatBRL(c.saldo)}
                              </span>
                              {c.atrasado ? (
                                <span className="text-destructive text-xs font-medium">
                                  em atraso
                                </span>
                              ) : null}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-sm">em dia</span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {acoes.length ? (
              <section className="mb-2">
                <h3 className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">
                  Ações
                </h3>
                <ul>
                  {acoes.map((d) => (
                    <li key={d.href + d.rotulo}>
                      <Link href={d.href} onClick={fechar} className={itemCls}>
                        <d.Icone aria-hidden="true" className="text-primary size-5 shrink-0" />
                        <span className="flex-1 font-medium">{d.rotulo}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {telas.length ? (
              <section className="mb-2">
                <h3 className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">
                  Telas
                </h3>
                <ul>
                  {telas.map((d) => (
                    <li key={d.href}>
                      <Link href={d.href} onClick={fechar} className={itemCls}>
                        <d.Icone aria-hidden="true" className="text-muted-foreground size-5 shrink-0" />
                        <span className="flex-1 font-medium">{d.rotulo}</span>
                        <ChevronRight aria-hidden="true" className="text-muted-foreground size-4" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {nada ? (
              <p className="text-muted-foreground px-3 py-6 text-center">
                Nada encontrado para &ldquo;{termo}&rdquo;.
              </p>
            ) : null}
            {carregando && clientes === null && buscaCliente ? (
              <p className="text-muted-foreground px-3 py-2 text-sm">Carregando os clientes…</p>
            ) : null}
          </div>

          <p
            className={cn(
              "text-muted-foreground border-border border-t px-4 py-3 text-sm",
              "max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
            )}
          >
            Acha sem acento, por pedaço do nome ou da referência e até com uma
            letra trocada. Enter abre o primeiro resultado.
          </p>
        </div>
      </dialog>
    </>
  );
}
