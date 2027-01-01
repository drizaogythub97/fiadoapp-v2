import type { ClienteComSaldo } from "@/lib/types/fiado";

/**
 * Contas do painel em blocos (modo Moderno). Funções puras: o servidor busca
 * os dados e elas só somam, separam e ordenam — dá para testar sem banco.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Quem deve agora: saldo acima de meio centavo (evita resto de arredondamento). */
const deve = (c: Pick<ClienteComSaldo, "saldo_devedor">) =>
  Number(c.saldo_devedor) > 0.004;

export type ResumoClientes = {
  /** Clientes com saldo em aberto. */
  devendo: number;
  /** Clientes com vencimento estourado e quanto eles devem juntos. */
  atrasados: number;
  devidoEmAtraso: number;
  /** Clientes que passaram do limite de crédito (o app só avisa). */
  acimaDoLimite: number;
  /** Os maiores saldos, do maior para o menor (só quem deve). */
  maiores: ClienteComSaldo[];
};

export function resumoDosClientes(
  clientes: readonly ClienteComSaldo[],
  quantosMaiores = 3,
): ResumoClientes {
  const devendo = clientes.filter(deve);
  const atrasados = devendo.filter((c) => c.inadimplente);
  return {
    devendo: devendo.length,
    atrasados: atrasados.length,
    devidoEmAtraso: round2(
      atrasados.reduce((total, c) => total + Number(c.saldo_devedor), 0),
    ),
    acimaDoLimite: clientes.filter((c) => c.acima_limite).length,
    maiores: [...devendo]
      .sort(
        (a, b) =>
          Number(b.saldo_devedor) - Number(a.saldo_devedor) ||
          a.nome.localeCompare(b.nome, "pt-BR"),
      )
      .slice(0, quantosMaiores),
  };
}

export type PagasEmAberto = {
  vendido: number;
  pago: number;
  emAberto: number;
  /** Porcentagens inteiras que somam 100 (ou 0 e 0 sem vendas). */
  pctPago: number;
  pctEmAberto: number;
};

/**
 * Das vendas do período, quanto já foi pago e quanto falta. Mesma conta da
 * tela de Analytics (Σ valor pago, inclusive parcial; em aberto = vendido −
 * pago), para o número do painel bater com o de lá.
 */
export function pagasEmAberto(
  vendas: readonly { valor_total: number | string; valor_pago: number | string }[],
): PagasEmAberto {
  const vendido = round2(vendas.reduce((t, v) => t + Number(v.valor_total), 0));
  const pago = round2(vendas.reduce((t, v) => t + Number(v.valor_pago), 0));
  const emAberto = round2(Math.max(0, vendido - pago));
  if (vendido <= 0) {
    return { vendido: 0, pago: 0, emAberto: 0, pctPago: 0, pctEmAberto: 0 };
  }
  const pctEmAberto = Math.round((emAberto / vendido) * 100);
  return { vendido, pago, emAberto, pctPago: 100 - pctEmAberto, pctEmAberto };
}

/** "de 1 cliente" / "de 3 clientes". */
export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}
