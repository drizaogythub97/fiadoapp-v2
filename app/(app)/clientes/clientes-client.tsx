"use client";

import {
  AlertTriangle,
  Check,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { m } from "@/components/app/moderno/estilos";
import { Avatar, Etiqueta, Vazio } from "@/components/app/moderno/pecas";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  filtrarComParecidos,
  normalizarBusca,
  textoDoCliente,
} from "@/lib/busca";
import { formatBRL, formatTelefone } from "@/lib/format";
import type { ClienteComSaldo } from "@/lib/types/fiado";
import { cn } from "@/lib/utils";

import { excluirCliente } from "./actions";

const LETRAS = Array.from({ length: 26 }, (_, i) =>
  String.fromCharCode(65 + i),
);

type Situacao = "todos" | "devedor" | "ok" | "atrasado" | "limite";

const SITUACOES: { valor: Situacao; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "devedor", rotulo: "Com débito" },
  { valor: "ok", rotulo: "Sem débito" },
];

export function nomeCompleto(c: {
  nome: string;
  sobrenome: string | null;
}): string {
  return c.sobrenome ? `${c.nome} ${c.sobrenome}` : c.nome;
}

/** Chips do modo Moderno: os recortes de sempre mais os dois do protótipo. */
const SITUACOES_MODERNO: { valor: Situacao; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "devedor", rotulo: "Com débito" },
  { valor: "atrasado", rotulo: "Atrasados" },
  { valor: "limite", rotulo: "Acima do limite" },
  { valor: "ok", rotulo: "Sem débito" },
];

/** Etiquetas de situação do cliente na lista do Moderno. */
function SituacaoDoCliente({ c }: { c: ClienteComSaldo }) {
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {c.inadimplente ? (
        <Etiqueta tom="perigo" Icone={Clock}>
          Atrasado
        </Etiqueta>
      ) : null}
      {c.acima_limite ? (
        <Etiqueta tom="aviso" Icone={AlertTriangle}>
          Acima do limite
        </Etiqueta>
      ) : null}
      {!c.inadimplente && !c.acima_limite ? (
        c.saldo_devedor > 0 ? (
          <Etiqueta tom="ok" Icone={Check}>
            Em dia
          </Etiqueta>
        ) : (
          <Etiqueta tom="ok" Icone={Check}>
            Quitado
          </Etiqueta>
        )
      ) : null}
    </span>
  );
}

export function ClientesClient({
  clientes,
  buscaInicial,
  moderno = false,
}: {
  clientes: ClienteComSaldo[];
  buscaInicial: string;
  /** Modo Moderno: lista num cartão só, chips de situação e inicial numa lista suspensa. */
  moderno?: boolean;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState(buscaInicial);
  const [letra, setLetra] = useState<string | null>(null);
  const [situacao, setSituacao] = useState<Situacao>("todos");
  const [excluindo, setExcluindo] = useState<ClienteComSaldo | null>(null);
  const [pending, startTransition] = useTransition();

  const { filtrados, aproximado } = useMemo(() => {
    let lista = clientes;
    if (letra) {
      lista = lista.filter((c) =>
        normalizarBusca(c.nome).startsWith(normalizarBusca(letra)),
      );
    }
    // Cada palavra em qualquer lugar do nome, sobrenome ou referência; sem
    // nenhum igual, os parecidos por erro de digitação (`lib/busca.ts`).
    const resultado = filtrarComParecidos(lista, busca, textoDoCliente);
    lista = resultado.itens;
    if (situacao === "devedor")
      lista = lista.filter((c) => c.saldo_devedor > 0);
    if (situacao === "ok") lista = lista.filter((c) => c.saldo_devedor <= 0);
    if (situacao === "atrasado") lista = lista.filter((c) => c.inadimplente);
    if (situacao === "limite") lista = lista.filter((c) => c.acima_limite);
    return { filtrados: lista, aproximado: resultado.aproximado };
  }, [clientes, letra, busca, situacao]);

  function confirmarExclusao() {
    if (!excluindo) return;
    const alvo = excluindo;
    startTransition(async () => {
      const result = await excluirCliente(alvo.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(`Cliente ${nomeCompleto(alvo)} excluído.`);
        setExcluindo(null);
        router.refresh();
      }
    });
  }

  if (moderno) {
    return (
      <div className="flex flex-col gap-3">
        {/* O foco aparece na moldura; o contorno global desenharia um segundo retângulo dentro dela. */}
        <div className="ring-input bg-card focus-within:ring-primary flex min-h-12 items-center gap-2.5 rounded-[0.75rem] px-3.5 ring-1 ring-inset focus-within:ring-2">
          <Search aria-hidden="true" className="text-muted-foreground size-5 shrink-0" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome, sobrenome, apelido ou referência"
            aria-label="Buscar cliente"
            style={{ outline: "none" }}
            className="placeholder:text-muted-foreground h-12 min-w-0 flex-1 bg-transparent text-base"
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
          {/* Celular: a fileira de chips desliza de lado, como no protótipo. */}
          <div
            role="group"
            aria-label="Filtrar por situação"
            className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-1 sm:flex-wrap sm:overflow-visible sm:px-0"
          >
            {SITUACOES_MODERNO.map(({ valor, rotulo }) => (
              <button
                key={valor}
                type="button"
                aria-pressed={situacao === valor}
                onClick={() => setSituacao(valor)}
                className={situacao === valor ? m.chipAtivo : m.chip}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5 sm:w-44">
            <span className={m.rotulo}>Inicial</span>
            <select
              value={letra ?? ""}
              onChange={(e) => setLetra(e.target.value || null)}
              className={m.campo}
            >
              <option value="">Todas</option>
              {LETRAS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p aria-live="polite" className="text-muted-foreground text-sm">
          {filtrados.length === 0
            ? null
            : aproximado
              ? `Nenhum cliente com “${busca.trim()}” escrito assim. ${filtrados.length === 1 ? "Este tem o nome parecido:" : "Estes têm o nome parecido:"}`
              : filtrados.length === 1
                ? "1 cliente encontrado"
                : `${filtrados.length} clientes encontrados`}
        </p>

        {filtrados.length === 0 ? (
          <div className={m.bloco}>
            <Vazio
              Icone={Users}
              acao={
                clientes.length === 0 ? (
                  <Link href="/clientes/novo" className={m.botaoPrincipal}>
                    <Plus aria-hidden="true" />
                    Cadastrar cliente
                  </Link>
                ) : null
              }
            >
              {clientes.length === 0
                ? "Nenhum cliente cadastrado ainda."
                : busca.trim()
                  ? `Nenhum cliente encontrado para "${busca.trim()}".`
                  : letra
                    ? `Nenhum cliente com a letra ${letra}.`
                    : "Nenhum cliente nesta situação."}
            </Vazio>
          </div>
        ) : (
          <ul className={m.lista}>
            {filtrados.map((c) => {
              const detalhe = [
                c.referencia,
                !c.referencia && c.telefone ? formatTelefone(c.telefone) : null,
                c.total_ativas > 0 ? `${c.total_ativas} ${c.total_ativas === 1 ? "venda ativa" : "vendas ativas"}` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={c.id}>
                  <Link href={`/clientes/${c.id}`} className={cn(m.item, m.itemAcao)}>
                    <Avatar nome={nomeCompleto(c)} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={m.itemTitulo}>{nomeCompleto(c)}</span>
                      {detalhe ? <span className={m.itemSub}>{detalhe}</span> : null}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={m.valor}>{formatBRL(c.saldo_devedor)}</span>
                      <SituacaoDoCliente c={c} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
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
          placeholder="Buscar por nome, sobrenome ou referência…"
          aria-label="Buscar cliente"
          className="minimal:max-sm:h-11 minimal:max-sm:pl-10 minimal:max-sm:text-sm h-13 pl-12 text-base"
        />
      </div>

      {/* mb-2 na legend: ela fica fora do layout flex do fieldset, então o
          gap não a afasta dos botões. */}
      <fieldset className="flex flex-col gap-2">
        <legend className="minimal:max-sm:text-xs text-muted-foreground mb-2 text-sm font-medium">
          Filtrar por situação
        </legend>
        {/* Minimalista: controle segmentado em terços — uma linha só. */}
        <div className="minimal:max-sm:grid minimal:max-sm:grid-cols-3 flex flex-wrap gap-2">
          {SITUACOES.map(({ valor, rotulo }) => (
            <Button
              key={valor}
              type="button"
              variant={situacao === valor ? "default" : "outline"}
              aria-pressed={situacao === valor}
              onClick={() => setSituacao(valor)}
              className="minimal:max-sm:h-10 minimal:max-sm:px-1 minimal:max-sm:text-sm h-11 flex-1 px-4 text-base sm:flex-initial"
            >
              {rotulo}
            </Button>
          ))}
        </div>
      </fieldset>

      {/* min-w-0: fieldset tem min-inline-size:min-content e estouraria a
          página com o conteúdo largo. */}
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="minimal:max-sm:text-xs text-muted-foreground mb-2 text-sm font-medium">
          Pesquise pela inicial do nome
        </legend>
        {/* Minimalista: dropdown nativo (pedido do dono, 2026-07-11) —
            "Todas" é o padrão; escolher a letra filtra na hora. */}
        <select
          value={letra ?? ""}
          onChange={(e) => setLetra(e.target.value || null)}
          aria-label="Pesquise pela inicial do nome"
          className="minimal:max-sm:block border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 hidden h-11 w-full rounded-lg border bg-transparent px-2.5 text-sm transition-colors outline-none focus-visible:ring-3"
        >
          <option value="">Todas as letras</option>
          {LETRAS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        {/* Modo Simples/desktop: grade de letras como sempre. */}
        <div className="minimal:max-sm:hidden flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant={letra === null ? "default" : "outline"}
            aria-pressed={letra === null}
            onClick={() => setLetra(null)}
            className="h-11 px-3 text-base"
          >
            Todos
          </Button>
          {LETRAS.map((l) => (
            <Button
              key={l}
              type="button"
              variant={letra === l ? "default" : "outline"}
              aria-pressed={letra === l}
              onClick={() => setLetra(letra === l ? null : l)}
              aria-label={`Clientes com a letra ${l}`}
              className="h-11 min-w-11 px-0 text-base"
            >
              {l}
            </Button>
          ))}
        </div>
      </fieldset>

      <p aria-live="polite" className="minimal:max-sm:text-xs text-muted-foreground text-base">
        {filtrados.length === 0
          ? null
          : aproximado
            ? `Nenhum cliente com “${busca.trim()}” escrito assim. ${filtrados.length === 1 ? "Este tem o nome parecido:" : "Estes têm o nome parecido:"}`
            : filtrados.length === 1
              ? "1 cliente encontrado"
              : `${filtrados.length} clientes encontrados`}
      </p>

      {filtrados.length === 0 ? (
        <EmptyState
          temClientes={clientes.length > 0}
          busca={busca}
          letra={letra}
        />
      ) : (
        <ul className="minimal:max-sm:gap-2 flex flex-col gap-3">
          {filtrados.map((c) => (
            <li
              key={c.id}
              // Minimalista: a linha inteira abre o detalhe (link esticado +
              // seta); Editar/Excluir ficam na tela do cliente. Nos outros
              // modos, card com os 3 botões como sempre.
              className="minimal:max-sm:gap-1.5 minimal:max-sm:p-3.5 ring-foreground/10 bg-card relative flex flex-col gap-3 rounded-xl p-4 ring-1"
            >
              <div className="minimal:max-sm:pr-6 flex flex-wrap items-center justify-between gap-2">
                <span className="minimal:max-sm:text-base text-foreground text-xl font-semibold">
                  <Link
                    href={`/clientes/${c.id}`}
                    className="minimal:max-sm:after:absolute minimal:max-sm:after:inset-0 minimal:max-sm:after:content-[''] hover:text-primary underline-offset-4 hover:underline"
                  >
                    {nomeCompleto(c)}
                  </Link>
                  {c.referencia ? (
                    <span className="minimal:max-sm:text-sm text-muted-foreground ml-2 text-base font-normal">
                      ({c.referencia})
                    </span>
                  ) : null}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {c.acima_limite ? (
                    <span
                      className="minimal:max-sm:px-2 minimal:max-sm:text-xs inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
                      aria-label={`Acima do limite de crédito de ${formatBRL(c.limite_efetivo ?? 0)}`}
                    >
                      <AlertTriangle aria-hidden="true" className="size-4" />
                      Acima do limite
                    </span>
                  ) : null}
                  {c.saldo_devedor > 0 ? (
                    <span className="minimal:max-sm:px-2 minimal:max-sm:text-xs bg-destructive/10 text-destructive inline-flex rounded-full px-3 py-1 text-sm font-semibold">
                      Deve {formatBRL(c.saldo_devedor)}
                    </span>
                  ) : (
                    <span className="minimal:max-sm:px-2 minimal:max-sm:text-xs inline-flex rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300">
                      Sem dívida
                    </span>
                  )}
                </div>
              </div>

              <div className="minimal:max-sm:text-xs minimal:max-sm:gap-x-3 text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-base">
                <span>
                  Ativas:{" "}
                  <strong className="text-foreground">{c.total_ativas}</strong>
                </span>
                <span>
                  Pagas:{" "}
                  <strong className="text-foreground">{c.total_pagas}</strong>
                </span>
                {c.telefone ? <span>{formatTelefone(c.telefone)}</span> : null}
              </div>

              <ChevronRight
                aria-hidden="true"
                className="minimal:max-sm:block text-muted-foreground absolute top-1/2 right-3 hidden size-5 -translate-y-1/2"
              />

              {/* Mobile: 3 botões em terços iguais (o wrap deixava 2+1
                  assimétrico). Desktop: largura natural. */}
              <div className="minimal:max-sm:hidden flex flex-wrap gap-2">
                <Link
                  href={`/clientes/${c.id}`}
                  className={cn(
                    buttonVariants(),
                    "h-12 flex-1 px-2 text-base sm:flex-initial sm:px-4",
                  )}
                  aria-label={`Detalhar ${nomeCompleto(c)}`}
                >
                  <Receipt aria-hidden="true" className="size-4" />
                  Detalhar
                </Link>
                <Link
                  href={`/clientes/${c.id}/editar`}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "h-12 flex-1 px-2 text-base sm:flex-initial sm:px-4",
                  )}
                  aria-label={`Editar ${nomeCompleto(c)}`}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Editar
                </Link>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setExcluindo(c)}
                  aria-label={`Excluir ${nomeCompleto(c)}`}
                  className="h-12 flex-1 px-2 text-base sm:flex-initial sm:px-4"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Excluir
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={excluindo !== null}
        onClose={() => {
          if (!pending) setExcluindo(null);
        }}
        title="Excluir cliente"
        description={
          excluindo ? (
            <>
              Tem certeza que deseja excluir{" "}
              <strong className="text-foreground">
                {nomeCompleto(excluindo)}
              </strong>
              ?
              <br />
              <span className="text-destructive">
                Todas as vendas e pagamentos deste cliente serão excluídos
                permanentemente.
              </span>
            </>
          ) : null
        }
        confirmLabel="Excluir"
        confirmVariant="destructive"
        onConfirm={confirmarExclusao}
        pending={pending}
      />
    </div>
  );
}

function EmptyState({
  temClientes,
  busca,
  letra,
}: {
  temClientes: boolean;
  busca: string;
  letra: string | null;
}) {
  const mensagem = !temClientes
    ? "Nenhum cliente cadastrado ainda."
    : busca.trim()
      ? `Nenhum cliente encontrado para "${busca.trim()}".`
      : letra
        ? `Nenhum cliente com a letra ${letra}.`
        : "Nenhum cliente nesta situação.";

  return (
    <div className="minimal:max-sm:p-6 bg-muted/40 flex flex-col items-center gap-3 rounded-xl p-10 text-center">
      <Users aria-hidden="true" className="minimal:max-sm:size-8 text-muted-foreground size-10" />
      <p className="minimal:max-sm:text-base text-lg font-medium">{mensagem}</p>
      {!temClientes ? (
        <Link
          href="/clientes/novo"
          className={cn(
            buttonVariants(),
            "minimal:max-sm:h-11 minimal:max-sm:text-base mt-2 h-13 px-6 text-lg font-medium",
          )}
        >
          <Plus aria-hidden="true" className="size-5" />
          Cadastrar cliente
        </Link>
      ) : null}
    </div>
  );
}
