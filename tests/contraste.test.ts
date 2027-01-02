import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

// Confere o contraste das cores do tema que aparecem juntas na tela. O WCAG
// AA pede 4,5:1 para texto comum. Foi assim que o terracota #C9503A passou
// anos no botão com 4,48:1, e o coral do tema escuro (o padrão) com 3,35:1:
// cada cor parecia certa sozinha, e ninguém mediu o par. Mudou um token ou a
// opacidade de um fundo? Este arquivo mede de novo.

const MINIMO_AA = 4.5;

const raiz = process.cwd();
const css = readFileSync(path.join(raiz, "app/globals.css"), "utf8");
const botao = readFileSync(path.join(raiz, "components/ui/button.tsx"), "utf8");

type Tema = Record<string, string>;

function lerTema(seletor: string): Tema {
  const inicio = css.indexOf(`${seletor} {`);
  if (inicio < 0) throw new Error(`Bloco ${seletor} não encontrado`);
  const bloco = css.slice(inicio, css.indexOf("}", inicio));
  const tema: Tema = {};
  for (const m of bloco.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tema[m[1]] = m[2].toLowerCase();
  }
  return tema;
}

function canal(valor: number): number {
  const s = valor / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function luminancia(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/** `bg-primary/90` do Tailwind: a cor com transparência pintada sobre o fundo. */
function sobre(cor: string, fundo: string, opacidade: number): string {
  const [c, f] = [rgb(cor), rgb(fundo)];
  return (
    "#" +
    c
      .map((v, i) => Math.round(v * opacidade + f[i] * (1 - opacidade)))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Opacidade de uma classe do botão, como `hover:bg-primary/90` → 0,9. */
function opacidadeDoBotao(classe: RegExp): number {
  const m = botao.match(classe);
  if (!m) throw new Error(`Classe ${classe} não encontrada em button.tsx`);
  return Number(m[1]) / 100;
}

const temas = { claro: lerTema(":root"), escuro: lerTema(".dark") } as const;

describe("contraste das cores do tema (AA, 4,5:1)", () => {
  for (const [nome, t] of Object.entries(temas)) {
    const pares: Array<[string, string, string]> = [
      ["texto comum", t["foreground"], t["background"]],
      ["texto no cartão", t["card-foreground"], t["card"]],
      ["texto no menu suspenso", t["popover-foreground"], t["popover"]],
      ["texto de apoio", t["muted-foreground"], t["background"]],
      ["texto de apoio no cartão", t["muted-foreground"], t["card"]],
      ["texto de apoio em fundo cinza", t["muted-foreground"], t["muted"]],
      ["botão principal", t["primary-foreground"], t["primary"]],
      [
        "botão principal com o mouse em cima",
        t["primary-foreground"],
        sobre(t["primary"], t["background"], opacidadeDoBotao(/default: "[^"]*hover:bg-primary\/(\d+)/)),
      ],
      ["texto na cor da marca", t["primary"], t["background"]],
      ["texto na cor da marca no cartão", t["primary"], t["card"]],
      ["texto na cor da marca em fundo cinza", t["primary"], t["muted"]],
      ["item ativo do menu (fundo a 10%)", t["primary"], sobre(t["primary"], t["background"], 0.1)],
      ["vermelho de alerta", t["destructive"], t["background"]],
      ["vermelho no cartão", t["destructive"], t["card"]],
      ["vermelho no menu suspenso", t["destructive"], t["popover"]],
      ["etiqueta vermelha (fundo a 10%)", t["destructive"], sobre(t["destructive"], t["background"], 0.1)],
      ["texto sobre o vermelho", t["destructive-foreground"], t["destructive"]],
      ["texto sobre o verde de sucesso", t["success-foreground"], t["success"]],
      ["texto sobre o âmbar de aviso", t["warning-foreground"], t["warning"]],
    ];

    if (nome === "claro") {
      pares.push([
        "botão Excluir com o mouse em cima",
        t["destructive"],
        sobre(t["destructive"], t["background"], opacidadeDoBotao(/destructive:\s*"[^"]*?\shover:bg-destructive\/(\d+)/)),
      ]);
    } else {
      pares.push(
        ["etiqueta na cor da marca (fundo a 15%)", t["primary"], sobre(t["primary"], t["background"], 0.15)],
        [
          "botão Excluir",
          t["destructive"],
          sobre(t["destructive"], t["background"], opacidadeDoBotao(/dark:bg-destructive\/(\d+)/)),
        ],
        [
          "botão Excluir com o mouse em cima",
          t["destructive"],
          sobre(t["destructive"], t["background"], opacidadeDoBotao(/dark:hover:bg-destructive\/(\d+)/)),
        ],
      );
    }

    for (const [rotulo, texto, fundo] of pares) {
      it(`tema ${nome}: ${rotulo} (${texto} sobre ${fundo})`, () => {
        expect(texto, `token ausente em ${rotulo}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(fundo, `token ausente em ${rotulo}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(contraste(texto, fundo)).toBeGreaterThanOrEqual(MINIMO_AA);
      });
    }
  }

  it("o terracota antigo reprovaria (prova que o teste morde)", () => {
    expect(contraste("#ffffff", "#c9503a")).toBeLessThan(MINIMO_AA);
    expect(contraste("#ffffff", "#e8624a")).toBeLessThan(MINIMO_AA);
  });
});

// O modo Moderno troca o fundo e os cartões (cinza-claro com cartão branco no
// claro) e põe cores de dado nos gráficos. Os tokens dele valem por cima do
// tema; o par precisa passar do mesmo jeito.
describe("contraste do modo Moderno (AA, 4,5:1; gráfico, 3:1)", () => {
  const modernos = {
    claro: { ...temas.claro, ...lerTema('html[data-ui-mode="moderno"]') },
    escuro: { ...temas.escuro, ...lerTema('html.dark[data-ui-mode="moderno"]') },
  } as const;

  for (const [nome, t] of Object.entries(modernos)) {
    // --dado-forte é a própria cor da marca (var(--primary)).
    const dadoForte = t["dado-forte"] ?? t["primary"];
    const texto: Array<[string, string, string]> = [
      ["texto comum", t["foreground"], t["background"]],
      ["texto no cartão", t["card-foreground"], t["card"]],
      ["texto de apoio", t["muted-foreground"], t["background"]],
      ["texto de apoio no cartão", t["muted-foreground"], t["card"]],
      ["texto de apoio em fundo cinza", t["muted-foreground"], t["muted"]],
      ["texto na cor da marca no cartão", t["primary"], t["card"]],
      ["item ativo do menu lateral (fundo a 10% no cartão)", t["primary"], sobre(t["primary"], t["card"], 0.1)],
      ["botão principal", t["primary-foreground"], t["primary"]],
      ["vermelho de atraso no cartão", t["destructive"], t["card"]],
      ["laranja de limite no cartão", t["warning"], t["card"]],
    ];
    for (const [rotulo, frente, fundo] of texto) {
      it(`Moderno ${nome}: ${rotulo} (${frente} sobre ${fundo})`, () => {
        expect(frente, `token ausente em ${rotulo}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(fundo, `token ausente em ${rotulo}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(contraste(frente, fundo)).toBeGreaterThanOrEqual(MINIMO_AA);
      });
    }
    // Barras: parte de gráfico pede 3:1 contra o cartão (WCAG 1.4.11).
    for (const [rotulo, cor] of [
      ["barra em aberto", dadoForte],
      ["barra paga", t["dado-neutro"]],
    ] as const) {
      it(`Moderno ${nome}: ${rotulo} se destaca do cartão (${cor})`, () => {
        expect(cor).toMatch(/^#[0-9a-f]{6}$/);
        expect(contraste(cor, t["card"])).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
