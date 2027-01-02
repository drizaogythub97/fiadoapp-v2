import Link from "next/link";
import { redirect } from "next/navigation";

import { AppNav } from "@/components/app/app-nav";
import { AppSwitcher } from "@/components/app/app-switcher";
import { BottomNav } from "@/components/app/bottom-nav";
import { LogoutButton } from "@/components/app/logout-button";
import { ModoChooser } from "@/components/app/modo-chooser";
import { BuscarTudo } from "@/components/app/moderno/buscar-tudo";
import { TrocaDeApp } from "@/components/app/moderno/troca-de-app";
import {
  AcaoPrincipal,
  MenuLateral,
} from "@/components/app/moderno/menu-lateral";
import { Toaster } from "@/components/ui/sonner";
import { MARCA_PADRAO, marcaDoUsuario } from "@/lib/marca";
import { createClient, obterUsuario } from "@/lib/supabase/server";
import { getUiModeFromCookie } from "@/lib/ui-mode/cookie";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const user = await obterUsuario();

  if (!user) {
    redirect("/login");
  }

  const displayName =
    (user.user_metadata?.full_name as string | undefined) ?? user.email;

  // As três não dependem uma da outra: vão JUNTAS. Em série, cada ida ao
  // banco é tempo que a pessoa espera com a tela em branco — e com a função
  // e o banco em continentes diferentes isso custava caro.
  //
  // - marca: a marca da loja (decisão F4d: profiles, só leitura).
  // - uiMode: modo de exibição do celular (cookie por aparelho). null =
  //   nunca escolheu, e aí renderiza a tela de escolha.
  // - ecoPrefs: atalho do ecossistema (opt-in), vale a conta nos dois apps.
  const [marca, uiMode, { data: ecoPrefs }] = await Promise.all([
    marcaDoUsuario(supabase, user.id),
    getUiModeFromCookie(),
    supabase
      .from("ecossistema_prefs")
      .select("switcher_ativo")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const mostrarSwitcher = Boolean(ecoPrefs?.switcher_ativo);

  // Modo Moderno (painel em blocos): menu lateral com os nomes no computador,
  // busca de tudo no topo e, no celular, a mesma barra de baixo do
  // Minimalista. As telas são as mesmas dos outros modos.
  if (uiMode === "moderno") {
    return (
      <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="bg-card border-border sticky top-0 hidden h-screen flex-col gap-5 border-r p-4 lg:flex print:hidden">
          <Link
            href="/dashboard"
            className="text-foreground flex items-center gap-3 px-1.5 py-1"
          >
            <LogoDaLoja logoUrl={marca.logoUrl} />
            <MarcaEmDuasLinhas nome={marca.nome} />
          </Link>
          <MenuLateral />
          <div className="mt-auto flex flex-col gap-3">
            {mostrarSwitcher ? <TrocaDeApp /> : null}
            <p
              className="text-muted-foreground truncate px-2 text-sm"
              aria-label="Usuário conectado"
            >
              {displayName}
            </p>
            <LogoutButton />
          </div>
        </aside>
        <div className="flex min-h-screen min-w-0 flex-col">
          <header className="bg-background border-border sticky top-0 z-30 border-b print:hidden">
            <div className="flex h-14 items-center gap-3 px-4 sm:h-16 lg:px-8">
              <Link
                href="/dashboard"
                className="text-foreground flex min-w-0 flex-1 items-center gap-2.5 lg:hidden"
              >
                <LogoDaLoja logoUrl={marca.logoUrl} pequena />
                <MarcaEmDuasLinhas nome={marca.nome} />
              </Link>
              <div className="hidden flex-1 lg:block" />
              <BuscarTudo />
              {mostrarSwitcher ? (
                <span className="sm:hidden">
                  <TrocaDeApp compacto />
                </span>
              ) : null}
              <AcaoPrincipal />
              <div className="hidden items-center gap-2 sm:flex lg:hidden">
                {mostrarSwitcher ? <AppSwitcher /> : null}
                <LogoutButton />
              </div>
            </div>
            <div className="hidden sm:block lg:hidden">
              <AppNav />
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 max-sm:pb-24 lg:px-8 lg:py-6">
            {children}
          </main>
        </div>
        <BottomNav
          displayName={displayName ?? ""}
          mostrarSwitcher={mostrarSwitcher}
        />
        <Toaster />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* No modo Minimalista (só mobile) o header encolhe, o Sair migra para
          o painel "Mais" da barra inferior e a nav do topo some. */}
      <header className="border-border bg-background border-b print:hidden">
        <div className="minimal:max-sm:h-12 mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            href="/dashboard"
            className="minimal:max-sm:text-lg text-foreground -my-1 flex items-center gap-3 py-1 text-xl font-semibold tracking-tight"
          >
            {/* A logo pode vir do Storage do Supabase — <img> simples, como
                nos comprovantes (sem remotePatterns no next/image). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={marca.logoUrl}
              alt=""
              width={40}
              height={40}
              className="minimal:max-sm:size-8 size-10 rounded-md object-contain"
            />
            <span>{marca.nome}</span>
          </Link>
          <div className="minimal:max-sm:hidden flex items-center gap-2">
            <span
              className="text-muted-foreground hidden text-base sm:inline"
              aria-label="Usuário conectado"
            >
              {displayName}
            </span>
            {mostrarSwitcher ? <AppSwitcher /> : null}
            <LogoutButton />
          </div>
        </div>
        <AppNav />
      </header>
      <main className="minimal:max-sm:py-4 minimal:max-sm:pb-24 mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {children}
      </main>
      <BottomNav
        displayName={displayName ?? ""}
        mostrarSwitcher={mostrarSwitcher}
      />
      {uiMode === null ? <ModoChooser /> : null}
      <Toaster />
    </div>
  );
}

/**
 * Nome da loja com o nome do app embaixo ("Mercadinho da Vila / FiadoApp"),
 * como no protótipo do Moderno. Sem nome próprio, só "FiadoApp".
 */
function MarcaEmDuasLinhas({ nome }: { nome: string }) {
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <strong className="truncate text-[0.9375rem] font-bold">{nome}</strong>
      {nome !== MARCA_PADRAO.nome ? (
        <span className="text-muted-foreground text-[0.8125rem]">FiadoApp</span>
      ) : null}
    </span>
  );
}

/**
 * A logo pode vir do Storage do Supabase — <img> simples, como nos
 * comprovantes (sem remotePatterns no next/image).
 */
function LogoDaLoja({
  logoUrl,
  pequena = false,
}: {
  logoUrl: string;
  pequena?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoUrl}
      alt=""
      width={40}
      height={40}
      className={
        pequena
          ? "size-8 shrink-0 rounded-md object-contain"
          : "size-10 shrink-0 rounded-md object-contain"
      }
    />
  );
}
