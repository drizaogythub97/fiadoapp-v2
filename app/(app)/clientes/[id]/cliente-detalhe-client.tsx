"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  FileText,
  History,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { BotaoComprovante } from "@/components/app/botao-comprovante";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { m } from "@/components/app/moderno/estilos";
import { Avatar, Etiqueta, Vazio, Voltar } from "@/components/app/moderno/pecas";
import {
  FormatoEscolha,
  type FormatoQuitacao,
} from "@/components/app/formato-escolha";
import { VendaOrigemBadge } from "@/components/app/origem-badge";
import { VendaStatusBadge } from "@/components/app/venda-status-badge";
import {
  isDesktop,
  useEmissorComprovante,
} from "@/components/receipt/emissor-comprovante";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatBRL,
  formatDataBR,
  formatTelefone,
  maskBRL,
  parseBRL,
} from "@/lib/format";
import {
  urlDoComprovanteComFormato,
  type PedidoComprovante,
} from "@/lib/comprovante";
import type { ClienteResumo, Venda } from "@/lib/types/fiado";
import { cn } from "@/lib/utils";
import { diasDeAtraso, linkCobrancaWhatsApp } from "@/lib/whatsapp";

import { registrarPagamento } from "../../vendas/actions";
import { excluirCliente } from "../actions";

type Cliente = ClienteResumo & {
  limite_credito: number | null;
  /** Individual ou o padrão das preferências (F4d-3). */
  limite_efetivo: number | null;
};

type Dialogo = "todas" | "selecionadas" | "parcial" | "excluir" | null;

export function ClienteDetalheClient({
  cliente,
  vendasAbertas,
  totalPagas,
  hoje,
  moderno = false,
}: {
  cliente: Cliente;
  vendasAbertas: Venda[];
  totalPagas: number;
  hoje: string;
  /** Modo Moderno: o saldo em destaque e as ações numa fileira, como no protótipo. */
  moderno?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  // Moderno: as três formas de receber abrem ao tocar em "Receber".
  const [receberAberto, setReceberAberto] = useState(false);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  const [valorParcial, setValorParcial] = useState("");
  // Valor opcional no diálogo "selecionadas": vazio = quita as marcadas por
  // inteiro; preenchido = abate esse valor da mais antiga entre as marcadas.
  const [valorSelecionadas, setValorSelecionadas] = useState("");
  // Formato do comprovante escolhido DENTRO do diálogo de quitação (fluxo
  // v1 pedido pelo dono): no celular gera e compartilha direto; no desktop
  // o toast abre o preview já no formato escolhido.
  const [formatoQuitacao, setFormatoQuitacao] =
    useState<FormatoQuitacao>("pdf");
  const { emitir, node: emissorNode } = useEmissorComprovante();

  const nomeCompleto = cliente.sobrenome
    ? `${cliente.nome} ${cliente.sobrenome}`
    : cliente.nome;

  const saldo = useMemo(
    () =>
      vendasAbertas.reduce(
        (soma, v) => soma + (v.valor_total - v.valor_pago),
        0,
      ),
    [vendasAbertas],
  );
  const somaSelecionadas = useMemo(
    () =>
      vendasAbertas
        .filter((v) => selecionadas.has(v.id))
        .reduce((soma, v) => soma + (v.valor_total - v.valor_pago), 0),
    [vendasAbertas, selecionadas],
  );
  const diasAtraso = vendasAbertas.reduce(
    (max, v) => Math.max(max, diasDeAtraso(v.data_vencimento, hoje)),
    0,
  );
  const emAtraso = diasAtraso > 0;
  const whatsapp = linkCobrancaWhatsApp({
    nome: cliente.nome,
    telefone: cliente.telefone,
    valorEmAberto: saldo,
    diasAtraso,
  });
  const acimaLimite =
    cliente.limite_efetivo !== null && saldo > cliente.limite_efetivo;

  function alternarSelecao(id: string) {
    setSelecionadas((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function fecharDialogo() {
    if (!pending) setDialogo(null);
  }

  function aposQuitar(totalPago: number, pagoEm: string | null) {
    const pedido: PedidoComprovante | null =
      pagoEm && formatoQuitacao !== "nenhum"
        ? { tipo: "quitacao", clienteId: cliente.id, em: pagoEm }
        : null;

    if (pedido && !isDesktop()) {
      // Celular: gera o documento e abre o compartilhamento nativo direto,
      // sem aba de preview (pedido do dono, 2026-07-11).
      toast.success(`Pagamento registrado: ${formatBRL(totalPago)}.`);
      void emitir(pedido, formatoQuitacao === "imagem" ? "imagem" : "pdf");
    } else {
      toast.success(`Pagamento registrado: ${formatBRL(totalPago)}.`, {
        duration: 10_000,
        action: pedido
          ? {
              label: "Ver comprovante",
              // Desktop: abre o preview já no formato escolhido no diálogo.
              // (Precisa do clique: window.open fora de gesto é bloqueado.)
              onClick: () =>
                window.open(
                  urlDoComprovanteComFormato(
                    pedido,
                    formatoQuitacao === "imagem" ? "imagem" : "pdf",
                  ),
                  "_blank",
                ),
            }
          : undefined,
      });
    }
    setDialogo(null);
    setSelecionadas(new Set());
    setValorParcial("");
    setValorSelecionadas("");
    router.refresh();
  }

  function quitarTodas() {
    startTransition(async () => {
      const result = await registrarPagamento({
        modo: "total",
        clienteId: cliente.id,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      aposQuitar(result.totalPago, result.pagoEm);
    });
  }

  function quitarSelecionadas() {
    // Valor em branco = quita as selecionadas por inteiro; valor informado =
    // abate esse valor da mais antiga entre as selecionadas.
    const bruto = valorSelecionadas.trim();
    let valor: number | undefined;
    if (bruto) {
      valor = parseBRL(valorSelecionadas);
      if (valor <= 0) {
        toast.error("Informe um valor maior que zero.");
        return;
      }
      if (valor > somaSelecionadas) {
        toast.error(
          `O valor não pode passar do total das selecionadas (${formatBRL(somaSelecionadas)}).`,
        );
        return;
      }
    }
    startTransition(async () => {
      const result = await registrarPagamento({
        modo: "selecionadas",
        clienteId: cliente.id,
        vendaIds: Array.from(selecionadas),
        valor,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      aposQuitar(result.totalPago, result.pagoEm);
    });
  }

  function quitarParcial() {
    const valor = parseBRL(valorParcial);
    if (valor <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (valor > saldo) {
      toast.error(
        `O valor não pode passar do total em aberto (${formatBRL(saldo)}).`,
      );
      return;
    }
    startTransition(async () => {
      const result = await registrarPagamento({
        modo: "parcial",
        clienteId: cliente.id,
        valor,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      aposQuitar(result.totalPago, result.pagoEm);
    });
  }

  function excluir() {
    startTransition(async () => {
      const result = await excluirCliente(cliente.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Cliente ${nomeCompleto} excluído.`);
      router.push("/clientes");
    });
  }

  // Diálogos de quitação e exclusão (os dois desenhos usam os mesmos).
  const dialogos = (
    <>
    {/* ── DIÁLOGOS ────────────────────────────────────────────────── */}
    <ConfirmDialog
      open={dialogo === "todas"}
      onClose={fecharDialogo}
      title="Quitar todas as vendas"
      description={
        vendasAbertas.length === 1 ? (
          <>
            A venda em aberto de{" "}
            <strong className="text-foreground">{nomeCompleto}</strong>, no
            valor de{" "}
            <strong className="text-foreground">{formatBRL(saldo)}</strong>,
            será marcada como paga.
          </>
        ) : (
          <>
            As {vendasAbertas.length} vendas em aberto de{" "}
            <strong className="text-foreground">{nomeCompleto}</strong>,
            somando{" "}
            <strong className="text-foreground">{formatBRL(saldo)}</strong>,
            serão marcadas como pagas.
          </>
        )
      }
      confirmLabel="Confirmar pagamento"
      onConfirm={quitarTodas}
      pending={pending}
    >
      <FormatoEscolha
        valor={formatoQuitacao}
        onChange={setFormatoQuitacao}
        disabled={pending}
      />
    </ConfirmDialog>

    <ConfirmDialog
      open={dialogo === "selecionadas"}
      onClose={fecharDialogo}
      title="Quitar vendas selecionadas"
      description={
        valorSelecionadas.trim() ? (
          <>
            O valor informado abate primeiro a mais antiga entre as{" "}
            {selecionadas.size === 1
              ? "venda selecionada"
              : `${selecionadas.size} vendas selecionadas`}
            . Total selecionado:{" "}
            <strong className="text-foreground">
              {formatBRL(somaSelecionadas)}
            </strong>
            .
          </>
        ) : selecionadas.size === 1 ? (
          <>
            A venda selecionada, no valor de{" "}
            <strong className="text-foreground">
              {formatBRL(somaSelecionadas)}
            </strong>
            , será marcada como paga.
          </>
        ) : (
          <>
            As {selecionadas.size} vendas selecionadas, somando{" "}
            <strong className="text-foreground">
              {formatBRL(somaSelecionadas)}
            </strong>
            , serão marcadas como pagas.
          </>
        )
      }
      confirmLabel="Confirmar pagamento"
      onConfirm={quitarSelecionadas}
      pending={pending}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="valor-selecionadas" className="text-base">
            Valor a pagar (opcional)
          </Label>
          <Input
            id="valor-selecionadas"
            inputMode="decimal"
            autoComplete="off"
            placeholder="R$ 0,00"
            value={valorSelecionadas}
            onChange={(e) => setValorSelecionadas(maskBRL(e.target.value))}
            onFocus={(e) => e.target.select()}
            className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 text-base"
          />
          <p className="text-muted-foreground text-sm">
            Deixe em branco para quitar as selecionadas por inteiro. Ou
            informe um valor menor para abater da mais antiga primeiro.
          </p>
        </div>
        <FormatoEscolha
          valor={formatoQuitacao}
          onChange={setFormatoQuitacao}
          disabled={pending}
        />
      </div>
    </ConfirmDialog>

    <ConfirmDialog
      open={dialogo === "parcial"}
      onClose={fecharDialogo}
      title="Quitar um valor"
      description={
        <>
          O valor pago abate primeiro as vendas mais antigas de{" "}
          <strong className="text-foreground">{nomeCompleto}</strong>. Total
          em aberto:{" "}
          <strong className="text-foreground">{formatBRL(saldo)}</strong>.
        </>
      }
      confirmLabel="Registrar pagamento"
      onConfirm={quitarParcial}
      pending={pending}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="valor-parcial" className="text-base">
            Valor recebido
          </Label>
          <Input
            id="valor-parcial"
            inputMode="decimal"
            autoComplete="off"
            placeholder="R$ 0,00"
            value={valorParcial}
            onChange={(e) => setValorParcial(maskBRL(e.target.value))}
            onFocus={(e) => e.target.select()}
            className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 text-base"
          />
        </div>
        <FormatoEscolha
          valor={formatoQuitacao}
          onChange={setFormatoQuitacao}
          disabled={pending}
        />
      </div>
    </ConfirmDialog>

    {emissorNode}

    <ConfirmDialog
      open={dialogo === "excluir"}
      onClose={fecharDialogo}
      title="Excluir cliente"
      description={
        <>
          Tem certeza que deseja excluir{" "}
          <strong className="text-foreground">{nomeCompleto}</strong>?
          <br />
          <span className="text-destructive">
            Todas as vendas e pagamentos deste cliente serão excluídos
            permanentemente.
          </span>
          {vendasAbertas.some((v) => v.origem === "gaveta") ? (
            <>
              <br />
              <span className="text-muted-foreground">
                Há vendas registradas no Gaveta: elas também saem do Gaveta e
                o estoque dos itens é devolvido.
              </span>
            </>
          ) : null}
        </>
      }
      confirmLabel="Excluir"
      confirmVariant="destructive"
      onConfirm={excluir}
      pending={pending}
    />
    </>
  );

  if (moderno) {
    const vencimentos = vendasAbertas
      .map((v) => v.data_vencimento)
      .filter((d): d is string => d !== null)
      .sort();
    const proximo = vencimentos.find((d) => d >= hoje) ?? null;
    const maisAntigo = vencimentos[0] ?? null;
    const apoio = [
      cliente.limite_efetivo !== null ? `Limite ${formatBRL(cliente.limite_efetivo)}` : null,
      proximo
        ? `próximo vencimento ${formatDataBR(proximo)}`
        : maisAntigo
          ? `venceu em ${formatDataBR(maisAntigo)}`
          : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <section className="flex max-w-3xl flex-col gap-3.5">
        <Voltar href="/clientes">Clientes</Voltar>
        <header className="-mt-2 flex items-center gap-3.5">
          <Avatar nome={nomeCompleto} className="size-[3.25rem] text-lg" />
          <div className="min-w-0">
            <h1 className="text-[1.625rem] leading-tight font-bold tracking-tight wrap-anywhere lg:text-[2rem]">
              {nomeCompleto}
            </h1>
            {cliente.referencia || cliente.telefone ? (
              <p className="text-muted-foreground mt-0.5 text-sm">
                {[cliente.referencia, cliente.telefone ? formatTelefone(cliente.telefone) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        </header>

        <section
          aria-label="Quanto deve"
          className={cn(
            m.bloco,
            "border-l-[3px] px-4 py-3.5",
            saldo > 0.004 ? (emAtraso ? "border-l-tom-perigo" : "border-l-primary") : "border-l-tom-ok",
          )}
        >
          <p className="text-muted-foreground text-sm font-semibold">Deve</p>
          <p
            className={cn(
              "font-dados text-[2.25rem] leading-tight font-bold tabular-nums",
              saldo > 0.004 ? (emAtraso ? "text-tom-perigo" : "text-foreground") : "text-tom-ok",
            )}
          >
            {formatBRL(saldo)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {emAtraso ? (
              <Etiqueta tom="perigo" Icone={Clock}>
                Atrasado · {diasAtraso} {diasAtraso === 1 ? "dia" : "dias"}
              </Etiqueta>
            ) : null}
            {acimaLimite ? (
              <Etiqueta tom="aviso" Icone={AlertTriangle}>
                Acima do limite
              </Etiqueta>
            ) : null}
            {saldo <= 0.004 ? (
              <Etiqueta tom="ok" Icone={CheckCircle2}>
                Sem dívida
              </Etiqueta>
            ) : null}
          </div>
          {apoio ? <p className="text-muted-foreground mt-1.5 text-sm">{apoio}</p> : null}
        </section>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setReceberAberto((aberto) => !aberto)}
            disabled={vendasAbertas.length === 0}
            aria-expanded={receberAberto}
            aria-controls="formas-de-receber"
            className={m.botaoPrincipal}
          >
            <Wallet aria-hidden="true" />
            Receber
          </button>
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={m.botao}>
              <MessageCircle aria-hidden="true" />
              Cobrar
            </a>
          ) : (
            <span aria-disabled="true" className={cn(m.botao, "pointer-events-none opacity-45")}>
              <MessageCircle aria-hidden="true" />
              Cobrar
            </span>
          )}
          {vendasAbertas.length > 0 ? (
            <BotaoComprovante
              pedido={{ tipo: "espelho-cliente", clienteId: cliente.id }}
              rotulo="Espelho"
              className="h-auto min-h-11 w-full"
            />
          ) : (
            <span aria-disabled="true" className={cn(m.botao, "pointer-events-none opacity-45")}>
              <FileText aria-hidden="true" />
              Espelho
            </span>
          )}
          <Link href={`/vendas/nova?cliente=${cliente.id}`} className={m.botao}>
            <Plus aria-hidden="true" />
            Nova venda
          </Link>
        </div>

        {receberAberto && vendasAbertas.length > 0 ? (
          <div id="formas-de-receber" className={cn(m.bloco, "flex flex-col gap-2")}>
            <p className="text-sm font-semibold">Como o cliente vai pagar?</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <button type="button" onClick={() => setDialogo("todas")} className={m.botaoPrincipal}>
                <CheckCircle2 aria-hidden="true" />
                Quitar tudo
              </button>
              <button
                type="button"
                disabled={selecionadas.size === 0}
                onClick={() => setDialogo("selecionadas")}
                className={m.botao}
              >
                <CheckSquare aria-hidden="true" />
                Quitar as marcadas
              </button>
              <button type="button" onClick={() => setDialogo("parcial")} className={m.botao}>
                <Wallet aria-hidden="true" />
                Quitar um valor
              </button>
            </div>
            {selecionadas.size === 0 ? (
              <p className="text-muted-foreground text-[0.8125rem]">
                Para quitar só algumas vendas, marque as caixinhas da lista abaixo.
              </p>
            ) : null}
          </div>
        ) : null}

        <h2 className={m.secao}>
          Vendas em aberto{vendasAbertas.length > 0 ? ` · ${vendasAbertas.length}` : ""}
        </h2>
        {vendasAbertas.length === 0 ? (
          <div className={m.bloco}>
            <Vazio Icone={CheckCircle2}>
              Este cliente não tem vendas em aberto.
              {totalPagas > 0
                ? ` Já quitou ${totalPagas === 1 ? "1 venda" : `${totalPagas} vendas`}.`
                : ""}
            </Vazio>
          </div>
        ) : (
          <>
            <ul className={m.lista}>
              {vendasAbertas.map((v) => {
                const restante = v.valor_total - v.valor_pago;
                const vencida = v.data_vencimento !== null && v.data_vencimento < hoje;
                return (
                  <li key={v.id} className="flex items-center gap-3 py-1 pr-2 pl-4">
                    <input
                      type="checkbox"
                      id={`venda-${v.id}`}
                      checked={selecionadas.has(v.id)}
                      onChange={() => alternarSelecao(v.id)}
                      aria-label={`Selecionar venda de ${formatDataBR(v.data_compra)} no valor de ${formatBRL(restante)}`}
                      className="accent-primary size-5 shrink-0 cursor-pointer"
                    />
                    <label
                      htmlFor={`venda-${v.id}`}
                      className="flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col justify-center py-1.5"
                    >
                      <span className="flex flex-wrap items-center gap-1.5 font-semibold">
                        {formatDataBR(v.data_compra)}
                        <VendaOrigemBadge origem={v.origem} />
                      </span>
                      <span className={cn(m.itemSub, vencida ? "text-tom-perigo" : undefined)}>
                        {v.data_vencimento
                          ? `${vencida ? "venceu em" : "vence em"} ${formatDataBR(v.data_vencimento)}`
                          : "sem vencimento"}
                        {v.status === "PARCIAL" ? ` · de ${formatBRL(v.valor_total)}` : ""}
                      </span>
                    </label>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={m.valor}>{formatBRL(restante)}</span>
                      {vencida ? (
                        <Etiqueta tom="perigo">Atrasada</Etiqueta>
                      ) : v.status === "PARCIAL" ? (
                        <Etiqueta tom="aviso">Paga em parte</Etiqueta>
                      ) : (
                        <Etiqueta tom="info">Em aberto</Etiqueta>
                      )}
                    </span>
                    <Link
                      href={`/vendas/${v.id}`}
                      aria-label={`Detalhar venda de ${formatDataBR(v.data_compra)}`}
                      className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-11 shrink-0 items-center justify-center rounded-[0.75rem]"
                    >
                      <ChevronRight aria-hidden="true" className="size-5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="text-muted-foreground text-sm">
              {totalPagas > 0
                ? `${totalPagas === 1 ? "1 venda já quitada" : `${totalPagas} vendas já quitadas`}.`
                : null}
            </p>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
          <div className="flex flex-wrap gap-1">
            <Link href={`/clientes/${cliente.id}/editar`} className={m.botaoDiscreto}>
              <Pencil aria-hidden="true" />
              Editar cliente
            </Link>
            <Link href={`/clientes/${cliente.id}/historico`} className={m.botaoDiscreto}>
              <History aria-hidden="true" />
              Ver histórico
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setDialogo("excluir")}
            className={cn(m.botaoDiscreto, "text-tom-perigo hover:bg-tom-perigo-fundo")}
          >
            <Trash2 aria-hidden="true" />
            Excluir cliente
          </button>
        </div>

        {dialogos}
      </section>
    );
  }

  return (
    <section className="minimal:max-sm:gap-4 flex max-w-2xl flex-col gap-6">
      {/* ── CABEÇALHO ───────────────────────────────────────────────── */}
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="minimal:max-sm:text-xl text-3xl font-bold tracking-tight">
            {nomeCompleto}
            {cliente.referencia ? (
              <span className="text-muted-foreground ml-2 text-xl font-normal">
                ({cliente.referencia})
              </span>
            ) : null}
          </h1>
          {vendasAbertas.length > 0 ? (
            <span className="bg-primary/10 text-primary inline-flex rounded-full px-3 py-1 text-sm font-medium">
              ●{" "}
              {vendasAbertas.length === 1
                ? "1 venda em aberto"
                : `${vendasAbertas.length} vendas em aberto`}
            </span>
          ) : (
            <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300">
              Sem dívida
            </span>
          )}
          {emAtraso ? (
            <span className="bg-destructive/10 text-destructive inline-flex rounded-full px-3 py-1 text-sm font-semibold">
              Em atraso
            </span>
          ) : null}
          {acimaLimite ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
              aria-label={`Acima do limite de crédito de ${formatBRL(cliente.limite_efetivo ?? 0)}`}
            >
              <AlertTriangle aria-hidden="true" className="size-4" />
              Acima do limite
            </span>
          ) : null}
        </div>
        {cliente.telefone ? (
          <p className="text-muted-foreground text-lg">
            {formatTelefone(cliente.telefone)}
          </p>
        ) : null}
      </header>

      {/* ── VENDAS EM ABERTO ────────────────────────────────────────── */}
      <div className="flex flex-col gap-3">
        <h2 className="minimal:max-sm:text-lg text-xl font-semibold tracking-tight">
          Vendas em aberto
        </h2>

        {vendasAbertas.length === 0 ? (
          <p className="minimal:max-sm:text-sm text-muted-foreground text-base">
            Este cliente não tem vendas em aberto.
            {totalPagas > 0
              ? ` Já quitou ${totalPagas === 1 ? "1 venda" : `${totalPagas} vendas`}.`
              : ""}
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {vendasAbertas.map((v) => {
                const restante = v.valor_total - v.valor_pago;
                const vencida =
                  v.data_vencimento !== null && v.data_vencimento < hoje;
                return (
                  <li
                    key={v.id}
                    className="ring-foreground/10 bg-card flex items-center gap-3 rounded-xl px-4 py-3 ring-1"
                  >
                    <input
                      type="checkbox"
                      id={`venda-${v.id}`}
                      checked={selecionadas.has(v.id)}
                      onChange={() => alternarSelecao(v.id)}
                      aria-label={`Selecionar venda de ${formatDataBR(v.data_compra)} no valor de ${formatBRL(restante)}`}
                      className="accent-primary size-6 shrink-0 cursor-pointer"
                    />
                    <label
                      htmlFor={`venda-${v.id}`}
                      className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold">
                          {formatDataBR(v.data_compra)}
                        </span>
                        {v.status === "PARCIAL" ? (
                          <VendaStatusBadge status="PARCIAL" />
                        ) : null}
                        <VendaOrigemBadge origem={v.origem} />
                      </span>
                      <span className="text-muted-foreground text-sm">
                        {v.data_vencimento ? (
                          <span className={vencida ? "text-destructive" : ""}>
                            {vencida ? "Venceu em" : "Vence em"}{" "}
                            {formatDataBR(v.data_vencimento)}
                          </span>
                        ) : (
                          "Sem vencimento"
                        )}
                      </span>
                    </label>
                    {/* No celular, o "de R$ total" da venda parcial desce
                        para a linha de baixo: numa linha só, a coluna do
                        valor tomava a largura e espremia a data e a etiqueta
                        "Parcial" até uma passar por cima da outra. */}
                    <div className="flex shrink-0 flex-col items-end gap-2 text-right">
                      <span className="text-base font-semibold">
                        {v.status === "PARCIAL" ? (
                          <>
                            <span className="whitespace-nowrap">
                              {formatBRL(restante)}
                            </span>{" "}
                            <span className="text-muted-foreground block text-sm font-normal whitespace-nowrap sm:inline">
                              de {formatBRL(v.valor_total)}
                            </span>
                          </>
                        ) : (
                          <span className="whitespace-nowrap">
                            {formatBRL(v.valor_total)}
                          </span>
                        )}
                      </span>
                      <Link
                        href={`/vendas/${v.id}`}
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "minimal:max-sm:h-10 minimal:max-sm:px-3 minimal:max-sm:text-sm h-11 px-4 text-base",
                        )}
                        aria-label={`Detalhar venda de ${formatDataBR(v.data_compra)}`}
                      >
                        Detalhar
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="bg-primary/10 flex items-center justify-between rounded-xl px-4 py-3 text-lg font-semibold">
              Total em aberto
              <span className="text-primary">{formatBRL(saldo)}</span>
            </p>

            {/* ── QUITAÇÕES ───────────────────────────────────────── */}
            <div className="grid gap-2 sm:grid-cols-3">
              <Button
                type="button"
                onClick={() => setDialogo("todas")}
                className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-13 text-base font-medium"
              >
                <CheckCircle2 aria-hidden="true" className="size-5" />
                Quitar todas
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={selecionadas.size === 0}
                onClick={() => setDialogo("selecionadas")}
                className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-13 text-base font-medium"
              >
                <CheckSquare aria-hidden="true" className="size-5" />
                Quitar selecionadas
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogo("parcial")}
                className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-13 text-base font-medium"
              >
                <Wallet aria-hidden="true" className="size-5" />
                Quitar um valor
              </Button>
            </div>
            {selecionadas.size === 0 ? (
              <p className="text-muted-foreground text-sm">
                Para quitar só algumas vendas, marque as caixinhas da lista.
              </p>
            ) : null}
            {totalPagas > 0 ? (
              <p className="text-muted-foreground text-sm">
                {totalPagas === 1
                  ? "1 venda já quitada."
                  : `${totalPagas} vendas já quitadas.`}
              </p>
            ) : null}
          </>
        )}
      </div>

      {/* ── OUTRAS AÇÕES ────────────────────────────────────────────────
          CTA primária em largura total; ações secundárias em grade de 2 que
          preenche a linha (item ímpar estica); destrutiva e navegação
          separadas em largura total — layout simétrico que aproveita a
          largura em vez de botões soltos de tamanhos diferentes. */}
      <div className="flex flex-col gap-2">
        <Link
          href={`/vendas/nova?cliente=${cliente.id}`}
          className={cn(
            buttonVariants(),
            "minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 w-full text-base font-medium",
          )}
        >
          <Plus aria-hidden="true" className="size-4" />
          Nova venda
        </Link>

        <div className="flex flex-wrap gap-2">
          {vendasAbertas.length > 0 ? (
            <BotaoComprovante
              pedido={{ tipo: "espelho-cliente", clienteId: cliente.id }}
              rotulo="Espelho das vendas"
              className="flex-1 basis-[calc(50%-0.25rem)]"
            />
          ) : null}
          <Link
            href={`/clientes/${cliente.id}/historico`}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "minimal:max-sm:h-10 minimal:max-sm:text-sm h-12 flex-1 basis-[calc(50%-0.25rem)] text-base",
            )}
          >
            <History aria-hidden="true" className="size-4" />
            Ver histórico
          </Link>
          <Link
            href={`/clientes/${cliente.id}/editar`}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "minimal:max-sm:h-10 minimal:max-sm:text-sm h-12 flex-1 basis-[calc(50%-0.25rem)] text-base",
            )}
          >
            <Pencil aria-hidden="true" className="size-4" />
            Editar cliente
          </Link>
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "minimal:max-sm:h-10 minimal:max-sm:text-sm h-12 flex-1 basis-[calc(50%-0.25rem)] text-base",
              )}
            >
              <MessageCircle aria-hidden="true" className="size-4" />
              Cobrar pelo WhatsApp
            </a>
          ) : null}
        </div>

        <Button
          type="button"
          variant="destructive"
          onClick={() => setDialogo("excluir")}
          className="minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 w-full text-base"
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Excluir cliente
        </Button>
      </div>

      <Link
        href="/clientes"
        className={cn(
          buttonVariants({ variant: "outline" }),
          "minimal:max-sm:h-11 minimal:max-sm:text-sm h-12 w-full text-base",
        )}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Voltar
      </Link>

      {dialogos}
    </section>
  );
}
