import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { devices, expect, test, type Page } from "@playwright/test";

import {
  createTestUser,
  deleteTestUser,
  userClient,
  type TestUser,
} from "../rls/helpers";
import {
  alvosGrandes,
  esperaContrasteAA,
  problemasDaTela,
  semRolagemHorizontal,
} from "./verificacoes";

/**
 * Modo Moderno (painel em blocos): o painel novo com os números certos, a
 * busca de tudo, o menu lateral e TODAS as telas do app cabendo, com contraste
 * AA e alvos de 44px — no computador e no celular, nos temas escuro (o padrão)
 * e claro. Conta descartável, apagada no fim com tudo o que criou.
 */

test.describe.configure({ mode: "serial" });
test.skip(
  !process.env.SUPABASE_SERVICE_ROLE_KEY,
  "Precisa do .env.local para criar a conta descartável.",
);

const ESTADO = path.resolve(__dirname, "../../test-results/.auth/moderno.json");
const FOTOS = process.env.FOTOS_MODERNO;

const FUSO = "America/Sao_Paulo";
const hoje = new Date().toLocaleDateString("en-CA", { timeZone: FUSO });
const mes = new Date().toLocaleString("pt-BR", { month: "long", timeZone: FUSO });

const CLIENTES = {
  maria: { nome: "Maria Aparecida", sobrenome: "Souza", referencia: "Cida" },
  jose: { nome: "José Carlos", sobrenome: "da Conceição", referencia: "Zé do Bar" },
  bruno: { nome: "Bruno", sobrenome: "Teles", referencia: null, limite_credito: 50 },
  ana: { nome: "Ana Lúcia", sobrenome: "Prado", referencia: null },
};

let user: TestUser;
const ids: Record<keyof typeof CLIENTES, string> = {
  maria: "",
  jose: "",
  bruno: "",
  ana: "",
};
let vendaDaMaria = "";

test.beforeAll(async ({ browser }, testInfo) => {
  user = await createTestUser("e2e-moderno");
  const app = userClient(user.accessToken);

  const { data: criados, error } = await app
    .from("fiado_clientes")
    .insert(Object.values(CLIENTES).map((c) => ({ user_id: user.id, ...c })))
    .select("id, nome");
  expect(error).toBeNull();
  for (const [chave, c] of Object.entries(CLIENTES)) {
    ids[chave as keyof typeof CLIENTES] = criados!.find(
      (x: { nome: string }) => x.nome === c.nome,
    )!.id;
  }

  const vender = (
    clienteId: string,
    itens: [string, number, number][],
    dataCompra: string,
    vencimento: string | null,
  ) =>
    app.rpc("fiado_registrar_venda", {
      p_itens: itens.map(([descricao, quantidade, valor_unitario]) => ({
        descricao,
        quantidade,
        valor_unitario,
      })),
      p_cliente_id: clienteId,
      p_cliente: null,
      p_data_compra: dataCompra,
      p_data_vencimento: vencimento,
      p_observacao: null,
    });

  // Maria: R$ 49 hoje, pagou R$ 20 → deve R$ 29.
  const daMaria = await vender(ids.maria, [["Arroz 5kg", 1, 30], ["Feijão 1kg", 2, 9.5]], hoje, null);
  expect(daMaria.error).toBeNull();
  vendaDaMaria = daMaria.data as string;
  const pagamento = await app.rpc("fiado_registrar_pagamento", {
    p_cliente_id: ids.maria,
    p_valor: 20,
    p_venda_ids: null,
  });
  expect(pagamento.error).toBeNull();
  // José: R$ 120 em novembro, vencido → inadimplente.
  const doJose = await vender(ids.jose, [["Cerveja lata", 24, 5]], "2026-11-10", "2026-11-20");
  expect(doJose.error).toBeNull();
  // Bruno: R$ 80 hoje com limite de R$ 50 → passou do limite.
  const doBruno = await vender(ids.bruno, [["Ração Mix 10kg", 1, 80]], hoje, null);
  expect(doBruno.error).toBeNull();

  mkdirSync(path.dirname(ESTADO), { recursive: true });
  writeFileSync(ESTADO, JSON.stringify({ cookies: [], origins: [] }));
  const contexto = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  const page = await contexto.newPage();
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(user.email);
  await page.locator("#password").fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/dashboard");
  await contexto.storageState({ path: ESTADO });
  await contexto.close();
});

test.afterAll(async () => {
  // O cascade de auth.users leva clientes, vendas, itens e pagamentos junto.
  if (user) await deleteTestUser(user);
});

test.use({ storageState: ESTADO });

async function usarModo(page: Page, modo: string, tema?: "light") {
  const url = test.info().project.use.baseURL!;
  await page.context().addCookies([
    { name: "fiado_ui_mode", value: modo, url },
    ...(tema ? [{ name: "fiado_theme", value: tema, url }] : []),
  ]);
}

async function foto(page: Page, nome: string) {
  // As barras crescem ao abrir: a foto espera a animação acabar.
  await page.waitForTimeout(600);
  const destino = FOTOS ? path.join(FOTOS, `${nome}.png`) : test.info().outputPath(`${nome}.png`);
  await page.screenshot({ path: destino, fullPage: true });
}

/**
 * Abre a tela, espera o conteúdo (não o carregando) aparecer e o React
 * montar a página. Sem esperar a montagem, contra a produção (mais lenta que
 * o local) o teste apertava Ctrl+K antes de o atalho existir.
 */
async function abrir(page: Page, rota: string) {
  await page.goto(rota);
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.waitForFunction(() => {
    const main = document.querySelector("main");
    return !!main && Object.keys(main).some((chave) => chave.startsWith("__react"));
  });
}

async function alturas(itens: ReturnType<Page["locator"]>) {
  return itens.evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().height)),
  );
}

const ROTAS = () => [
  "/dashboard",
  "/clientes",
  "/clientes/novo",
  `/clientes/${ids.maria}`,
  `/clientes/${ids.maria}/editar`,
  `/clientes/${ids.maria}/historico`,
  "/vendas",
  "/vendas/nova",
  `/vendas/${vendaDaMaria}`,
  "/inadimplentes",
  "/relatorios",
  "/analytics",
  "/configuracoes",
  "/configuracoes/preferencias",
  "/configuracoes/conta",
  "/ecossistema",
];

/** Passa por todas as telas e reprova uma vez, com tudo o que achou. */
async function varrerTelas(page: Page, alvos: boolean) {
  const achados: Record<string, string[]> = {};
  for (const rota of ROTAS()) {
    await abrir(page, rota);
    const problemas = await problemasDaTela(page, { alvos });
    if (problemas.length) achados[rota] = problemas;
  }
  expect(achados).toEqual({});
}

async function conferirPainel(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-ui-mode", "moderno");
  const numeros = page.getByRole("list", { name: "Números do fiado" }).getByRole("listitem");
  await expect(numeros).toHaveCount(4);
  await expect(numeros.nth(0)).toContainText("A receber");
  await expect(numeros.nth(0)).toContainText("R$ 229,00");
  await expect(numeros.nth(0)).toContainText("de 3 clientes");
  await expect(numeros.nth(1)).toContainText("Vendas ativas");
  await expect(numeros.nth(1)).toContainText("3");
  await expect(numeros.nth(2)).toContainText("Inadimplentes");
  await expect(numeros.nth(2)).toContainText("R$ 120,00 em atraso");
  await expect(numeros.nth(3)).toContainText("4");
  await expect(numeros.nth(3)).toContainText("1 passou do limite");
  // Os quatro números do mesmo tamanho.
  expect(new Set(await alturas(numeros)).size).toBe(1);

  // Das vendas do mês: Maria R$ 49 (pagou 20) e Bruno R$ 80 → 109 em aberto.
  const doMes = page.getByRole("link", { name: new RegExp(`Pagas e em aberto · ${mes}`) });
  await expect(doMes).toContainText("R$ 109,00");
  await expect(doMes).toContainText("Em aberto · 84%");
  await expect(doMes).toContainText("Pago · 16%");
  await expect(doMes).toContainText("R$ 129,00");

  const maiores = page.getByRole("list", { name: "Maiores saldos" }).getByRole("link");
  await expect(maiores).toHaveCount(3);
  await expect(maiores.nth(0)).toContainText("José Carlos da Conceição");
  await expect(maiores.nth(0)).toContainText("em atraso");
  await expect(maiores.nth(1)).toContainText("Bruno Teles");
  await expect(maiores.nth(2)).toContainText("Maria Aparecida Souza");

  const atalhos = page.getByRole("region", { name: "Atalhos rápidos" }).getByRole("link");
  await expect(atalhos).toHaveCount(4);
  expect(new Set(await alturas(atalhos)).size).toBe(1);
  const larguras = await atalhos.evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().width)),
  );
  expect(new Set(larguras).size).toBe(1);
}

test.describe("computador", () => {
  test.beforeEach(async ({ page }) => {
    await usarModo(page, "moderno");
  });

  test("painel em blocos: números certos e blocos do mesmo tamanho", async ({ page }) => {
    await abrir(page, "/dashboard");
    await conferirPainel(page);
    await semRolagemHorizontal(page);
    await alvosGrandes(page);
    await esperaContrasteAA(page);
    await foto(page, "fiado-painel-computador-escuro");
  });

  test("buscar tudo: apelido, erro de digitação, ação e Enter", async ({ page }) => {
    await abrir(page, "/dashboard");
    await page.keyboard.press("Control+k");
    const dialogo = page.getByRole("dialog", { name: "Buscar tudo" });
    await expect(dialogo).toBeVisible();
    const campo = dialogo.getByRole("textbox", { name: "Buscar cliente, ação ou tela" });
    await expect(campo).toBeFocused();

    await campo.fill("ze bar");
    await expect(dialogo.getByRole("link", { name: /José Carlos da Conceição/ })).toBeVisible();

    await campo.fill("maira sousa");
    const maria = dialogo.getByRole("link", { name: /Maria Aparecida Souza/ });
    await expect(maria).toBeVisible();
    await expect(maria).toContainText("nome parecido");

    await campo.fill("cobrar");
    await expect(dialogo.getByRole("link", { name: "Cobrar quem está atrasado" })).toBeVisible();
    await foto(page, "fiado-buscar-tudo-computador");

    await campo.fill("cida");
    await expect(dialogo.getByRole("link", { name: /Maria Aparecida Souza/ })).toBeVisible();
    await campo.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/clientes/${ids.maria}$`));
    await expect(dialogo).toBeHidden();
  });

  test("menu lateral marca a tela; a ação do topo some na nova venda", async ({ page }) => {
    await abrir(page, "/dashboard");
    const menu = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(menu).toHaveCount(1);
    await expect(menu.getByRole("link", { name: "Painel" })).toHaveAttribute("aria-current", "page");
    await menu.getByRole("link", { name: "Inadimplentes" }).click();
    await expect(page).toHaveURL(/\/inadimplentes$/);
    await expect(menu.getByRole("link", { name: "Inadimplentes" })).toHaveAttribute("aria-current", "page");

    const topo = page.getByRole("banner");
    await expect(topo.getByRole("link", { name: "Nova venda" })).toBeVisible();
    await topo.getByRole("link", { name: "Nova venda" }).click();
    await expect(page).toHaveURL(/\/vendas\/nova$/);
    await expect(topo.getByRole("link", { name: "Nova venda" })).toHaveCount(0);
  });

  test("todas as telas cabem, com contraste AA e alvos grandes (escuro)", async ({ page }) => {
    await varrerTelas(page, true);
  });

  test("todas as telas no tema claro", async ({ page }) => {
    await usarModo(page, "moderno", "light");
    await varrerTelas(page, false);
    await abrir(page, "/dashboard");
    await foto(page, "fiado-painel-computador-claro");
  });

  test("Preferências: entra no Moderno e volta ao Simples", async ({ page }) => {
    await usarModo(page, "simples");
    await abrir(page, "/configuracoes/preferencias");
    const grupo = page.getByRole("radiogroup", { name: "Modo de exibição" });
    await expect(grupo.getByRole("radio")).toHaveCount(3);
    await expect(grupo.getByRole("radio", { name: /Simples/ })).toHaveAttribute("aria-checked", "true");
    const buscar = page.getByRole("button", { name: "Buscar tudo" });
    await expect(buscar).toHaveCount(0);

    await grupo.getByRole("radio", { name: /Moderno/ }).click();
    await expect(buscar).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-ui-mode", "moderno");
    await expect(grupo.getByRole("radio", { name: /Moderno/ })).toHaveAttribute("aria-checked", "true");

    await grupo.getByRole("radio", { name: /Simples/ }).click();
    await expect(buscar).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-ui-mode", "simples");
  });
});

test.describe("celular", () => {
  const pixel = devices["Pixel 7"];
  test.use({
    viewport: pixel.viewport,
    userAgent: pixel.userAgent,
    deviceScaleFactor: pixel.deviceScaleFactor,
    isMobile: pixel.isMobile,
    hasTouch: pixel.hasTouch,
  });

  test("primeira visita: a escolha oferece o Moderno", async ({ page }) => {
    await page.context().clearCookies({ name: "fiado_ui_mode" });
    await page.goto("/dashboard");
    const escolha = page.getByRole("dialog", {
      name: "Como você prefere usar o FiadoApp no celular?",
    });
    await expect(escolha).toBeVisible();
    await escolha.getByRole("button", { name: /Moderno/ }).click();
    await expect(escolha).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-ui-mode", "moderno");
    await expect(page.getByRole("list", { name: "Números do fiado" })).toBeVisible();
  });

  test("painel: números em duas colunas e a barra de baixo", async ({ page }) => {
    await usarModo(page, "moderno");
    await abrir(page, "/dashboard");
    await conferirPainel(page);
    const numeros = page.getByRole("list", { name: "Números do fiado" }).getByRole("listitem");
    const [a, b] = [await numeros.nth(0).boundingBox(), await numeros.nth(1).boundingBox()];
    expect(Math.round(a!.y)).toBe(Math.round(b!.y));
    const barra = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(barra).toBeVisible();
    await expect(barra.getByRole("link", { name: "Painel" })).toHaveAttribute("aria-current", "page");
    await semRolagemHorizontal(page);
    await alvosGrandes(page);
    await esperaContrasteAA(page);
    await foto(page, "fiado-painel-celular-escuro");
  });

  test("buscar tudo ocupa a tela e acha pelo apelido", async ({ page }) => {
    await usarModo(page, "moderno");
    await abrir(page, "/dashboard");
    await page.getByRole("button", { name: "Buscar tudo" }).click();
    const dialogo = page.getByRole("dialog", { name: "Buscar tudo" });
    await expect(dialogo).toBeVisible();
    const caixa = await dialogo.boundingBox();
    expect(Math.round(caixa!.width)).toBe(pixel.viewport.width);
    await dialogo.getByRole("textbox", { name: "Buscar cliente, ação ou tela" }).fill("ze bar");
    await expect(dialogo.getByRole("link", { name: /José Carlos da Conceição/ })).toBeVisible();
    await foto(page, "fiado-buscar-tudo-celular");
  });

  test("todas as telas cabem, com contraste AA e alvos grandes (escuro)", async ({ page }) => {
    await usarModo(page, "moderno");
    await varrerTelas(page, true);
  });

  test("todas as telas no tema claro", async ({ page }) => {
    await usarModo(page, "moderno", "light");
    await varrerTelas(page, false);
    await abrir(page, "/dashboard");
    await foto(page, "fiado-painel-celular-claro");
  });
});

test.describe("telas do Moderno", () => {
  test.beforeEach(async ({ page }) => {
    await usarModo(page, "moderno");
  });

  test("clientes: a receber no cabeçalho, chips de situação e a inicial", async ({ page }) => {
    await abrir(page, "/clientes");
    await expect(page.getByText(/R\$\s229,00 a receber de 3 clientes/)).toBeVisible();
    const lista = page.getByRole("main").getByRole("list").getByRole("link");
    await expect(lista).toHaveCount(4);
    const situacao = page.getByRole("group", { name: "Filtrar por situação" });
    await situacao.getByRole("button", { name: "Atrasados" }).click();
    await expect(situacao.getByRole("button", { name: "Atrasados" })).toHaveAttribute("aria-pressed", "true");
    await expect(lista).toHaveCount(1);
    await expect(lista.first()).toContainText("José Carlos da Conceição");
    await expect(lista.first()).toContainText("Atrasado");
    await situacao.getByRole("button", { name: "Acima do limite" }).click();
    await expect(lista).toHaveCount(1);
    await expect(lista.first()).toContainText("Bruno Teles");
    await situacao.getByRole("button", { name: "Todos" }).click();
    await page.getByLabel("Inicial").selectOption("M");
    await expect(lista).toHaveCount(1);
    await expect(lista.first()).toContainText("Maria Aparecida Souza");
    // Os chips trocam de cor com transição: mede depois de ela acabar.
    await page.waitForTimeout(400);
    await semRolagemHorizontal(page);
    await alvosGrandes(page);
    await esperaContrasteAA(page);
  });

  test("cliente: o saldo em destaque e o Receber abre as formas de pagar", async ({ page }) => {
    await abrir(page, `/clientes/${ids.jose}`);
    const deve = page.getByRole("region", { name: "Quanto deve" });
    await expect(deve).toContainText("R$ 120,00");
    await expect(deve).toContainText(/Atrasado · \d+ dias/);
    await expect(page.getByRole("link", { name: "Nova venda" }).last()).toBeVisible();
    await expect(page.getByRole("button", { name: "Espelho" })).toBeVisible();

    await page.getByRole("button", { name: "Receber" }).click();
    const marcadas = page.getByRole("button", { name: "Quitar as marcadas" });
    await expect(page.getByRole("button", { name: "Quitar tudo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Quitar um valor" })).toBeVisible();
    await expect(marcadas).toBeDisabled();
    await page.getByRole("checkbox").first().check();
    await expect(marcadas).toBeEnabled();
    await marcadas.click();
    await expect(page.getByRole("dialog", { name: "Quitar vendas selecionadas" })).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("link", { name: "Editar cliente" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Excluir cliente" })).toBeVisible();
    await semRolagemHorizontal(page);
    await alvosGrandes(page);
    await esperaContrasteAA(page);
  });

  test("vendas: começa nas em aberto, com chips de situação e de origem", async ({ page }) => {
    await abrir(page, "/vendas");
    const situacao = page.getByRole("group", { name: "Filtrar por situação" });
    await expect(situacao.getByRole("button", { name: "Em aberto" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("3 vendas neste filtro")).toBeVisible();
    await situacao.getByRole("button", { name: "Atrasadas" }).click();
    await expect(page.getByText("1 venda neste filtro")).toBeVisible();
    await expect(page.getByRole("main").getByRole("list")).toContainText("José Carlos da Conceição");
    await page.getByRole("group", { name: "Filtrar por origem" }).getByRole("button", { name: "Gaveta" }).click();
    await expect(page.getByText("0 vendas neste filtro")).toBeVisible();
    await expect(page.getByText("Nenhuma venda encontrada com esses filtros.")).toBeVisible();
  });

  test("inadimplentes: o atraso e o valor de cada um", async ({ page }) => {
    await abrir(page, "/inadimplentes");
    await expect(page.getByText(/1 cliente com pagamento atrasado · R\$\s120,00 devidos/)).toBeVisible();
    const linha = page.getByRole("main").getByRole("listitem").filter({ hasText: "José Carlos da Conceição" });
    await expect(linha).toContainText("R$ 120,00");
    await expect(linha).toContainText(/\d+ dias de atraso/);
  });
});

test.describe("fluxo", () => {
  test("nova venda no Moderno: anota e o painel soma", async ({ page }) => {
    await usarModo(page, "moderno");
    await abrir(page, "/vendas/nova");
    await page.getByLabel("Buscar cliente já cadastrado").fill("ana lucia");
    await page.getByRole("button", { name: /Ana Lúcia Prado/ }).click();
    await page.getByLabel(/^Qtd/).first().fill("2");
    await page.getByLabel(/^Descrição/).first().fill("Pão de forma");
    await page.getByLabel(/^Valor unit/).first().fill("8,50");
    await page.getByRole("button", { name: "Salvar venda" }).click();
    await expect(page.getByText("Venda registrada com sucesso!")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/clientes/${ids.ana}$`));

    await abrir(page, "/dashboard");
    const numeros = page.getByRole("list", { name: "Números do fiado" }).getByRole("listitem");
    await expect(numeros.nth(0)).toContainText("R$ 246,00");
    await expect(numeros.nth(0)).toContainText("de 4 clientes");
  });
});
