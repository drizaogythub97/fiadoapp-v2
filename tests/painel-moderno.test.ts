import { describe, expect, it } from "vitest";

import { pagasEmAberto, plural, resumoDosClientes } from "@/lib/painel-moderno";
import type { ClienteComSaldo } from "@/lib/types/fiado";

function cliente(
  nome: string,
  saldo: number,
  extra: Partial<ClienteComSaldo> = {},
): ClienteComSaldo {
  return {
    id: nome,
    nome,
    sobrenome: null,
    referencia: null,
    telefone: null,
    limite_credito: null,
    limite_efetivo: null,
    saldo_devedor: saldo,
    total_ativas: 0,
    total_pagas: 0,
    inadimplente: false,
    acima_limite: false,
    ...extra,
  };
}

describe("resumoDosClientes", () => {
  const lista = [
    cliente("Ana", 0),
    cliente("Bia", 120.5, { inadimplente: true }),
    cliente("Caio", 300, { acima_limite: true }),
    cliente("Davi", 80.25, { inadimplente: true }),
    cliente("Edu", 300),
    // Resto de arredondamento não conta como dívida.
    cliente("Fabi", 0.001),
  ];

  it("conta quem deve, quem está em atraso e quanto", () => {
    const r = resumoDosClientes(lista);
    expect(r.devendo).toBe(4);
    expect(r.atrasados).toBe(2);
    expect(r.devidoEmAtraso).toBe(200.75);
    expect(r.acimaDoLimite).toBe(1);
  });

  it("os maiores saldos vêm do maior para o menor; empate, por nome", () => {
    const r = resumoDosClientes(lista);
    expect(r.maiores.map((c) => c.nome)).toEqual(["Caio", "Edu", "Bia"]);
  });

  it("ninguém devendo: lista vazia e zeros", () => {
    const r = resumoDosClientes([cliente("Ana", 0)]);
    expect(r).toMatchObject({ devendo: 0, atrasados: 0, devidoEmAtraso: 0, maiores: [] });
  });

  it("saldo que chega como texto (numeric do Postgres) também soma", () => {
    const r = resumoDosClientes([
      cliente("Gil", "10.10" as unknown as number, { inadimplente: true }),
      cliente("Hugo", "0.20" as unknown as number, { inadimplente: true }),
    ]);
    expect(r.devidoEmAtraso).toBe(10.3);
  });
});

describe("pagasEmAberto", () => {
  it("soma o vendido, o pago (inclusive parcial) e o que falta", () => {
    const r = pagasEmAberto([
      { valor_total: 100, valor_pago: 100 },
      { valor_total: 50, valor_pago: 20 },
      { valor_total: "30.30", valor_pago: "0" },
    ]);
    expect(r).toEqual({
      vendido: 180.3,
      pago: 120,
      emAberto: 60.3,
      pctPago: 67,
      pctEmAberto: 33,
    });
  });

  it("as porcentagens sempre somam 100", () => {
    const r = pagasEmAberto([
      { valor_total: 3, valor_pago: 1 },
      { valor_total: 3, valor_pago: 1 },
      { valor_total: 3, valor_pago: 0 },
    ]);
    expect(r.pctPago + r.pctEmAberto).toBe(100);
  });

  it("sem vendas no período: tudo zero, sem dividir por zero", () => {
    expect(pagasEmAberto([])).toEqual({
      vendido: 0,
      pago: 0,
      emAberto: 0,
      pctPago: 0,
      pctEmAberto: 0,
    });
  });
});

describe("plural", () => {
  it("escolhe a palavra pelo número", () => {
    expect(plural(1, "cliente", "clientes")).toBe("1 cliente");
    expect(plural(0, "cliente", "clientes")).toBe("0 clientes");
    expect(plural(3, "passou", "passaram")).toBe("3 passaram");
  });
});
