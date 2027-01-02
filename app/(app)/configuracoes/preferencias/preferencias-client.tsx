"use client";

import {
  LayoutDashboard,
  LayoutGrid,
  Moon,
  Search,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sugerirPorBusca, textoDoCliente } from "@/lib/busca";
import { formatBRL } from "@/lib/format";
import {
  gravarModoNoNavegador,
  trocaPedeServidor,
  type UiMode,
} from "@/lib/ui-mode/modos";
import { cn } from "@/lib/utils";
import type { ClienteComSaldo } from "@/lib/types/fiado";

import { salvarLimiteCliente, salvarLimitePadrao } from "./actions";
import { MarcaSection } from "./marca-section";

type Tema = "light" | "dark";
type ModoUi = UiMode;

/** Valor inicial dos inputs de limite: número → "500.00"-like sem R$. */
const limiteParaInput = (v: number | null) => (v === null ? "" : String(v));

/** Botões do tema como segmentado, só no Moderno. */
const SEG_ATIVO =
  "moderno:bg-card moderno:text-foreground moderno:shadow-[0_1px_2px_rgb(16_24_40/0.18)] moderno:ring-1 moderno:ring-border moderno:hover:bg-card";
const SEG = "moderno:bg-transparent moderno:text-muted-foreground moderno:hover:text-foreground";

export function PreferenciasClient({
  temaInicial,
  modoUiInicial,
  limitePadraoInicial,
  clientes,
  marcaNome,
  logoUrl,
}: {
  temaInicial: Tema;
  /** null = nunca escolheu (o padrão efetivo é "simples"). */
  modoUiInicial: ModoUi | null;
  limitePadraoInicial: number | null;
  clientes: ClienteComSaldo[];
  /** brand_name salvo (cru, "" quando não configurado) e URL da logo. */
  marcaNome: string;
  logoUrl: string | null;
}) {
  const [tema, setTema] = useState<Tema>(temaInicial);
  const [modoUi, setModoUi] = useState<ModoUi>(modoUiInicial ?? "simples");
  const router = useRouter();
  const [, startModo] = useTransition();
  const [busca, setBusca] = useState("");
  const [clienteLimite, setClienteLimite] = useState<ClienteComSaldo | null>(
    null,
  );
  const [salvandoPadrao, startPadrao] = useTransition();
  const limitePadraoRef = useRef<HTMLInputElement>(null);

  function trocarTema(novo: Tema) {
    setTema(novo);
    // Cookie legível pelo servidor (SSR) e pelo script anti-FOUC da F1.
    document.cookie = `fiado_theme=${novo}; path=/; max-age=31536000; samesite=lax`;
    const root = document.documentElement;
    root.classList.toggle("dark", novo === "dark");
    root.style.colorScheme = novo;
  }

  function trocarModoUi(novo: ModoUi) {
    if (novo === modoUi) return;
    // Escolha por aparelho, como o tema. O atributo aplica na hora (variant
    // `minimal` do CSS); o cookie mantém no SSR das próximas navegações. O
    // Moderno troca também a casca e o painel, que vêm do servidor: entrar ou
    // sair dele pede uma nova renderização.
    const pedeServidor = trocaPedeServidor(modoUi, novo);
    setModoUi(novo);
    gravarModoNoNavegador(novo);
    if (pedeServidor) startModo(() => router.refresh());
  }

  function submeterLimitePadrao(e: React.FormEvent) {
    e.preventDefault();
    const valor = limitePadraoRef.current?.value ?? "";
    startPadrao(async () => {
      const { error } = await salvarLimitePadrao(valor);
      if (error) toast.error(error);
      else toast.success("Limite padrão salvo.");
    });
  }

  // Os mais parecidos com o que se digitou vêm primeiro (`lib/busca.ts`).
  const filtrados = useMemo(
    () => sugerirPorBusca(clientes, busca, textoDoCliente, 6),
    [clientes, busca],
  );

  return (
    <div className="flex flex-col gap-5">
      {/* ── TEMA ──────────────────────────────────────────────────── */}
      <Card>
        {/* Minimalista: cabeçalho com divisor — separa a explicação do
            controle (a tela parecia um bloco só, tudo "grudado"). */}
        <CardHeader className="minimal:max-sm:border-b minimal:max-sm:border-border/60 minimal:max-sm:pb-3">
          <CardTitle className="minimal:max-sm:text-base text-xl">
            Tema do aplicativo
          </CardTitle>
          <CardDescription className="minimal:max-sm:text-sm text-base">
            O FiadoApp é escuro por padrão. A escolha fica salva neste aparelho.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Minimalista: controle segmentado em metades — escolha de 2
              opções vira uma linha organizada de ponta a ponta. */}
          <div
            // Moderno: um segmentado (trilho cinza, o escolhido em cartão branco).
            className="minimal:max-sm:grid minimal:max-sm:grid-cols-2 moderno:inline-grid moderno:grid-cols-2 moderno:gap-0.5 moderno:rounded-[0.75rem] moderno:bg-trilho moderno:p-[3px] flex flex-wrap gap-2"
            role="group"
            aria-label="Tema"
          >
            <Button
              type="button"
              variant={tema === "dark" ? "default" : "outline"}
              aria-pressed={tema === "dark"}
              onClick={() => trocarTema("dark")}
              className={cn(
                "minimal:max-sm:h-11 minimal:max-sm:px-2 minimal:max-sm:text-sm moderno:h-11 moderno:max-sm:h-11 moderno:rounded-[0.5625rem] moderno:border-0 h-12 px-5 text-base",
                tema === "dark" ? SEG_ATIVO : SEG,
              )}
            >
              <Moon aria-hidden="true" className="size-5" />
              Escuro
            </Button>
            <Button
              type="button"
              variant={tema === "light" ? "default" : "outline"}
              aria-pressed={tema === "light"}
              onClick={() => trocarTema("light")}
              className={cn(
                "minimal:max-sm:h-11 minimal:max-sm:px-2 minimal:max-sm:text-sm moderno:h-11 moderno:max-sm:h-11 moderno:rounded-[0.5625rem] moderno:border-0 h-12 px-5 text-base",
                tema === "light" ? SEG_ATIVO : SEG,
              )}
            >
              <Sun aria-hidden="true" className="size-5" />
              Claro
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── MODO DE EXIBIÇÃO ────────────────────────────────────────── */}
      <Card>
        <CardHeader className="minimal:max-sm:border-b minimal:max-sm:border-border/60 minimal:max-sm:pb-3">
          <CardTitle className="minimal:max-sm:text-base text-xl">
            Modo de exibição
          </CardTitle>
          <CardDescription className="minimal:max-sm:text-sm text-base">
            Vale só neste aparelho. No computador, Simples e Minimalista ficam
            iguais; o Moderno muda também o computador.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Modo de exibição"
          >
            {(
              [
                {
                  valor: "simples",
                  rotulo: "Simples",
                  descricao: "Botões grandes e menu sempre visível no celular.",
                  Icone: LayoutGrid,
                },
                {
                  valor: "minimalista",
                  rotulo: "Minimalista",
                  descricao:
                    "Visual compacto no celular, com a barra de navegação embaixo.",
                  Icone: Smartphone,
                },
                {
                  valor: "moderno",
                  rotulo: "Moderno",
                  descricao:
                    "Painel em blocos e uma busca só para tudo. Muda também o computador.",
                  Icone: LayoutDashboard,
                },
              ] as const
            ).map(({ valor, rotulo, descricao, Icone }) => {
              const ativo = modoUi === valor;
              return (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => trocarModoUi(valor)}
                  className={cn(
                    "flex min-h-14 items-start gap-3 rounded-xl p-4 text-left ring-1 transition-colors focus-visible:ring-2",
                    ativo
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "bg-card ring-input hover:bg-muted",
                  )}
                >
                  <Icone aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                  <span className="flex flex-col gap-0.5">
                    <span className="minimal:max-sm:text-base text-lg font-semibold">
                      {rotulo}
                    </span>
                    <span
                      className={cn(
                        "text-sm",
                        ativo
                          ? "text-primary-foreground/90"
                          : "text-muted-foreground",
                      )}
                    >
                      {descricao}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ── MARCA DA LOJA (recurso nativo do Fiado) ───────────────── */}
      <MarcaSection nomeInicial={marcaNome} logoUrlInicial={logoUrl} />

      {/* ── LIMITE PADRÃO ─────────────────────────────────────────── */}
      <Card>
        <CardHeader className="minimal:max-sm:border-b minimal:max-sm:border-border/60 minimal:max-sm:pb-3">
          <CardTitle className="minimal:max-sm:text-base text-xl">
            Limite de crédito padrão
          </CardTitle>
          <CardDescription className="minimal:max-sm:text-sm text-base">
            Vale para clientes sem limite próprio. Ao passar do limite o app só
            avisa — a venda nunca é bloqueada.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={submeterLimitePadrao}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="minimal:max-sm:gap-1.5 flex flex-1 flex-col gap-2 sm:max-w-xs">
              <Label htmlFor="limite-padrao" className="minimal:max-sm:text-sm text-base">
                Limite padrão (R$)
              </Label>
              <Input
                ref={limitePadraoRef}
                id="limite-padrao"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="Vazio = sem limite"
                defaultValue={limiteParaInput(limitePadraoInicial)}
                className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 text-base"
              />
            </div>
            <Button
              type="submit"
              disabled={salvandoPadrao}
              className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 px-6 text-base font-medium"
            >
              {salvandoPadrao ? "Salvando…" : "Salvar"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ── LIMITE POR CLIENTE ────────────────────────────────────── */}
      <Card>
        <CardHeader className="minimal:max-sm:border-b minimal:max-sm:border-border/60 minimal:max-sm:pb-3">
          <CardTitle className="minimal:max-sm:text-base text-xl">
            Limite por cliente
          </CardTitle>
          <CardDescription className="minimal:max-sm:text-sm text-base">
            O limite individual sobrepõe o padrão. O valor salva sozinho ao sair
            do campo.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {clientes.length === 0 ? (
            <p className="minimal:max-sm:text-sm text-muted-foreground text-base">
              Nenhum cliente cadastrado ainda.
            </p>
          ) : (
            <>
              {/* Busca com dropdown (pedido do dono, 2026-07-11): nada de
                  listar todos os clientes na página. */}
              <div className="relative sm:max-w-sm">
                <Search
                  aria-hidden="true"
                  className="text-muted-foreground absolute top-1/2 left-3 size-5 -translate-y-1/2"
                />
                <Input
                  type="search"
                  role="combobox"
                  aria-expanded={busca.trim().length > 0}
                  aria-controls="limite-busca-resultados"
                  autoComplete="off"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar cliente pelo nome…"
                  aria-label="Buscar cliente pelo nome"
                  className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 pl-10 text-base"
                />
                {busca.trim().length > 0 ? (
                  <ul
                    id="limite-busca-resultados"
                    className="border-border bg-card absolute z-10 mt-2 w-full overflow-hidden rounded-xl border shadow-lg"
                  >
                    {filtrados.length === 0 ? (
                      <li className="text-muted-foreground px-4 py-3 text-base">
                        Nenhum cliente encontrado.
                      </li>
                    ) : (
                      filtrados.map((c) => (
                        <li key={c.id}>
                          {/* Altura MÍNIMA, não fixa: nome comprido quebra a
                              linha em vez de invadir a opção de baixo. */}
                          <button
                            type="button"
                            onClick={() => {
                              setClienteLimite(c);
                              setBusca("");
                            }}
                            className="minimal:max-sm:min-h-11 minimal:max-sm:text-sm hover:bg-muted focus-visible:bg-muted flex min-h-12 w-full flex-wrap items-center gap-x-2 px-4 py-2 text-left text-base leading-snug outline-none"
                          >
                            <span className="font-medium">
                              {c.sobrenome ? `${c.nome} ${c.sobrenome}` : c.nome}
                            </span>
                            {c.referencia ? (
                              <span className="text-muted-foreground text-sm">
                                ({c.referencia})
                              </span>
                            ) : null}
                            {c.limite_credito !== null ? (
                              <span className="text-muted-foreground ml-auto text-sm">
                                Limite: {formatBRL(c.limite_credito)}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                ) : null}
              </div>

              {clienteLimite ? (
                <LinhaLimiteCliente
                  key={clienteLimite.id}
                  cliente={clienteLimite}
                  onFechar={() => setClienteLimite(null)}
                />
              ) : (
                <p className="minimal:max-sm:text-sm text-muted-foreground text-base">
                  Busque um cliente para ver e ajustar o limite dele.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LinhaLimiteCliente({
  cliente,
  onFechar,
}: {
  cliente: ClienteComSaldo;
  onFechar: () => void;
}) {
  const [salvando, startSalvar] = useTransition();
  // Último valor persistido — evita re-salvar quando nada mudou no blur.
  const salvoRef = useRef(limiteParaInput(cliente.limite_credito));

  const nomeCompleto = cliente.sobrenome
    ? `${cliente.nome} ${cliente.sobrenome}`
    : cliente.nome;

  function salvar(valor: string) {
    if (valor.trim() === salvoRef.current.trim()) return;
    startSalvar(async () => {
      const { error } = await salvarLimiteCliente(cliente.id, valor);
      if (error) {
        toast.error(error);
      } else {
        salvoRef.current = valor;
        toast.success(`Limite de ${nomeCompleto} salvo.`);
      }
    });
  }

  // Camadas empilhadas com folga: identificação (nome + situação), depois o
  // campo com rótulo — nada de texto espremido em coluna ao lado do input.
  return (
    <div className="ring-foreground/10 bg-muted/30 flex flex-col gap-3 rounded-xl p-4 ring-1">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-base font-semibold">
            {nomeCompleto}
            {cliente.referencia ? (
              <span className="text-muted-foreground text-sm ml-1.5 font-normal">
                ({cliente.referencia})
              </span>
            ) : null}
          </span>
          <span className="text-muted-foreground text-sm">
            {cliente.limite_credito !== null
              ? `Limite atual: ${formatBRL(cliente.limite_credito)}`
              : "Sem limite próprio (vale o padrão)"}
          </span>
        </div>
        <button
          type="button"
          onClick={onFechar}
          aria-label={`Fechar ajuste de limite de ${nomeCompleto}`}
          className="text-muted-foreground hover:text-foreground hover:bg-muted -mt-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-lg"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      {cliente.saldo_devedor > 0 ? (
        <span className="bg-destructive/10 text-destructive inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold">
          Deve {formatBRL(cliente.saldo_devedor)}
        </span>
      ) : (
        <span className="inline-flex w-fit rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300">
          Em dia
        </span>
      )}

      <div className="flex flex-col gap-1.5 sm:max-w-xs">
        <Label htmlFor={`limite-${cliente.id}`} className="text-sm">
          Novo limite (R$)
        </Label>
        <Input
          id={`limite-${cliente.id}`}
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          placeholder="Vazio = sem limite próprio"
          defaultValue={limiteParaInput(cliente.limite_credito)}
          aria-label={`Limite de crédito de ${nomeCompleto}`}
          disabled={salvando}
          onBlur={(e) => salvar(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="minimal:max-sm:text-sm h-11 text-base"
        />
      </div>
    </div>
  );
}
