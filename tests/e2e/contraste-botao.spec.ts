import { expect, test, type Page } from "@playwright/test";

/**
 * O botão "Entrar" como o navegador pinta, nos dois temas e com o mouse em
 * cima: letra e fundo medidos na própria tela, não nos tokens. Completa
 * `tests/contraste.test.ts`, que mede os pares de cores do tema.
 *
 * Até janeiro de 2027 o botão terracota dava 4,48:1 no tema claro e 3,35:1 no
 * escuro (o padrão do FiadoApp) — abaixo do mínimo AA de 4,5:1.
 */

const MINIMO_AA = 4.5;

type Rgb = [number, number, number];

function canal(valor: number): number {
  const s = valor / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function contraste(a: Rgb, b: Rgb): number {
  const lum = ([r, g, b]: Rgb) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
  const [claro, escuro] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/**
 * Cores do botão já compostas: o fundo pode ter transparência (`bg-primary/90`
 * no hover), então ele é pintado sobre o fundo do primeiro ancestral opaco,
 * num canvas de 1 pixel — o mesmo cálculo que o navegador faz na tela.
 */
async function coresDoBotao(page: Page): Promise<{ texto: Rgb; fundo: Rgb }> {
  return page.locator('button[type="submit"]').evaluate((botao) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas indisponível");

    const pintar = (camadas: string[]): [number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      for (const cor of camadas) {
        ctx.fillStyle = "#010203";
        ctx.fillStyle = cor;
        if (ctx.fillStyle === "#010203") throw new Error(`cor não lida: ${cor}`);
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };

    const transparente = (cor: string) =>
      cor === "transparent" || /rgba\(.*,\s*0\)$/.test(cor) || /\/\s*0\)$/.test(cor);

    let ancestral = botao.parentElement;
    const camadas: string[] = [];
    while (ancestral) {
      const cor = getComputedStyle(ancestral).backgroundColor;
      if (!transparente(cor)) {
        camadas.unshift(cor);
        if (!/rgba|\/\s*0?\.\d+\)$/.test(cor)) break;
      }
      ancestral = ancestral.parentElement;
    }
    if (camadas.length === 0) camadas.push("#ffffff");

    const estilo = getComputedStyle(botao);
    const fundo = pintar([...camadas, estilo.backgroundColor]);
    const texto = pintar([`rgb(${fundo.join(",")})`, estilo.color]);
    return { texto, fundo };
  }) as Promise<{ texto: Rgb; fundo: Rgb }>;
}

for (const tema of ["escuro", "claro"] as const) {
  test(`botão principal legível no tema ${tema}, parado e com o mouse em cima`, async ({
    page,
    context,
    baseURL,
  }) => {
    if (tema === "claro") {
      await context.addCookies([{ name: "fiado_theme", value: "light", url: baseURL! }]);
    }
    await page.goto("/login");
    const botao = page.locator('button[type="submit"]');
    await expect(botao).toBeVisible();
    await expect(page.locator("html")).toHaveClass(tema === "escuro" ? /\bdark\b/ : /^(?!.*\bdark\b)/);

    const parado = await coresDoBotao(page);
    expect(
      contraste(parado.texto, parado.fundo),
      `parado: ${parado.texto} sobre ${parado.fundo}`,
    ).toBeGreaterThanOrEqual(MINIMO_AA);

    await botao.hover();
    await page.waitForTimeout(400);
    const emCima = await coresDoBotao(page);
    expect(
      contraste(emCima.texto, emCima.fundo),
      `com o mouse em cima: ${emCima.texto} sobre ${emCima.fundo}`,
    ).toBeGreaterThanOrEqual(MINIMO_AA);
  });
}
