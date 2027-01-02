import { expect, type Page } from "@playwright/test";

/**
 * Verificações de tela que rodam direto no navegador, sem dependência nova
 * (as mesmas do Gaveta): nada rola para o lado, alvo de toque com 44px e
 * contraste AA do WCAG 2.1 — 4,5:1 para texto comum, 3:1 para texto grande
 * (≥24px, ou ≥18,66px em negrito). Compõe as cores com transparência sobre o
 * fundo real (o app usa muito `bg-primary/10`).
 */

export async function semRolagemHorizontal(page: Page) {
  const estouro = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(estouro, "a tela rola para o lado").toBeLessThanOrEqual(1);
}

/** Botões e campos do <main> com menos de 44px de altura. */
async function alvosPequenos(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return [];
    const alvos = Array.from(
      main.querySelectorAll<HTMLElement>("button, input, select, a[href]"),
    );
    return alvos
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false; // invisível
        // Quem recebe o toque pode ser o RÓTULO, não o campo: o que envolve a
        // caixa de seleção ou o ligado a ela por `for` (o texto da venda ao
        // lado da caixa, na página do cliente). Tocar nele marca a caixa,
        // como o navegador faz; vale o maior dos dois.
        const rotulos = [
          el.closest("label"),
          ...Array.from((el as HTMLInputElement).labels ?? []),
        ].filter((x): x is HTMLLabelElement => x !== null);
        let altura = Math.max(
          r.height,
          ...rotulos.map((x) => x.getBoundingClientRect().height),
        );
        // A área de toque pode crescer por um pseudo-elemento absoluto com
        // margem negativa, sem mexer no layout (`after:-inset-1.5`): o
        // toque vale na caixa dele.
        for (const qual of ["::before", "::after"]) {
          const p = getComputedStyle(el, qual);
          if (p.content === "none" || p.content === "normal" || p.position !== "absolute") continue;
          const [topo, baixo] = [parseFloat(p.top), parseFloat(p.bottom)];
          if (Number.isNaN(topo) || Number.isNaN(baixo)) continue;
          altura = Math.max(altura, r.height - topo - baixo);
        }
        if (el.className.includes("sr-only")) return false;
        // Links de texto corrido não são alvos de bloco; a regra de 44px
        // vale para botões e campos.
        const ehLinkDeTexto =
          el.tagName === "A" && !el.className.includes("h-1") && !el.className.includes("min-h");
        // Arredonda ao centésimo: no meio da animação de entrada da tela a
        // caixa mede 43,99998 px, e um alvo de 44 px exatos não é pequeno.
        return !ehLinkDeTexto && Math.round(altura * 100) / 100 < 44;
      })
      .map((el) => `${el.tagName}.${el.className}`.slice(0, 80));
  });
}

/** Botões e campos dentro do <main> com pelo menos 44px de altura. */
export async function alvosGrandes(page: Page) {
  expect(await alvosPequenos(page), "alvos de toque abaixo de 44px").toEqual([]);
}

type ProblemaContraste = {
  texto: string;
  seletor: string;
  razao: number;
  minimo: number;
};

async function problemasDeContraste(page: Page): Promise<ProblemaContraste[]> {
  return page.evaluate(() => {
    type RGBA = [number, number, number, number];
    function parseCor(valor: string): RGBA | null {
      const m = valor.match(
        /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/,
      );
      if (!m) return null;
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    }
    function compor(frente: RGBA, fundo: RGBA): RGBA {
      const a = frente[3];
      return [
        frente[0] * a + fundo[0] * (1 - a),
        frente[1] * a + fundo[1] * (1 - a),
        frente[2] * a + fundo[2] * (1 - a),
        1,
      ];
    }
    function luminancia([r, g, b]: RGBA): number {
      const canal = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
    }
    function razao(a: RGBA, b: RGBA): number {
      const la = luminancia(a);
      const lb = luminancia(b);
      const [claro, escuro] = la > lb ? [la, lb] : [lb, la];
      return (claro + 0.05) / (escuro + 0.05);
    }
    function fundoEfetivo(el: Element): RGBA {
      const camadas: RGBA[] = [];
      let atual: Element | null = el;
      while (atual) {
        const cor = parseCor(getComputedStyle(atual).backgroundColor);
        if (cor && cor[3] > 0) {
          camadas.push(cor);
          if (cor[3] === 1) break;
        }
        atual = atual.parentElement;
      }
      let base: RGBA = parseCor(getComputedStyle(document.body).backgroundColor) ?? [255, 255, 255, 1];
      if (base[3] < 1) base = [255, 255, 255, 1];
      for (let i = camadas.length - 1; i >= 0; i--) base = compor(camadas[i], base);
      return base;
    }

    const main = document.querySelector("main");
    if (!main) return [];
    const problemas: ProblemaContraste[] = [];
    for (const el of Array.from(main.querySelectorAll<HTMLElement>("*"))) {
      const textoDireto = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (textoDireto.length === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const estilo = getComputedStyle(el);
      if (estilo.visibility === "hidden" || estilo.opacity === "0") continue;
      const corTexto = parseCor(estilo.color);
      if (!corTexto) continue;
      const fundo = fundoEfetivo(el);
      const texto = corTexto[3] < 1 ? compor(corTexto, fundo) : corTexto;
      const tamanho = parseFloat(estilo.fontSize);
      const peso = Number(estilo.fontWeight) || 400;
      const grande = tamanho >= 24 || (tamanho >= 18.66 && peso >= 700);
      const minimo = grande ? 3 : 4.5;
      const valor = razao(texto, fundo);
      if (valor + 0.05 < minimo) {
        problemas.push({
          texto: textoDireto.slice(0, 40),
          seletor: `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 60),
          razao: Math.round(valor * 100) / 100,
          minimo,
        });
      }
    }
    return problemas;
  });
}

/** Falha listando cada texto do <main> abaixo do mínimo AA. */
export async function esperaContrasteAA(page: Page) {
  expect(await problemasDeContraste(page), "texto abaixo do contraste AA").toEqual([]);
}

/**
 * Tudo o que está errado numa tela, em frases: para a varredura juntar as
 * telas todas e reprovar UMA vez com a lista completa.
 */
export async function problemasDaTela(
  page: Page,
  { alvos = true }: { alvos?: boolean } = {},
): Promise<string[]> {
  const problemas: string[] = [];
  const estouro = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  if (estouro > 1) problemas.push(`rola ${estouro}px para o lado`);
  if (alvos) {
    for (const alvo of await alvosPequenos(page)) problemas.push(`alvo < 44px: ${alvo}`);
  }
  for (const c of await problemasDeContraste(page)) {
    problemas.push(`contraste ${c.razao} < ${c.minimo}: "${c.texto}" (${c.seletor})`);
  }
  return problemas;
}
