"use client";

import {
  BarChart3,
  Clock,
  LayoutDashboard,
  Plus,
  Receipt,
  Settings,
  TrendingUp,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

// Mesmos destinos e nomes do menu do topo (AppNav), agora com espaço para os
// nomes ficarem sempre à vista.
const ITENS = [
  { href: "/dashboard", label: "Painel", Icon: LayoutDashboard },
  { href: "/clientes", label: "Clientes", Icon: Users },
  { href: "/vendas", label: "Vendas", Icon: Receipt },
  { href: "/inadimplentes", label: "Inadimplentes", Icon: Clock },
  { href: "/relatorios", label: "Relatórios", Icon: BarChart3 },
  { href: "/analytics", label: "Analytics", Icon: TrendingUp },
  { href: "/configuracoes", label: "Configurações", Icon: Settings },
] as const;

// O Ecossistema mora fora de /configuracoes, mas se chega a ele por lá.
const CONFIG_ROTAS = ["/ecossistema"] as const;

function ativo(pathname: string, href: string): boolean {
  return (
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href === "/configuracoes" &&
      CONFIG_ROTAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`)))
  );
}

/** Menu lateral do modo Moderno no computador: os nomes sempre à vista. */
export function MenuLateral() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegação principal">
      <ul className="flex flex-col gap-0.5">
        {ITENS.map(({ href, label, Icon }) => {
          const atual = ativo(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={atual ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors",
                  atual
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Botão de ação do topo (computador); some na própria tela de nova venda. */
export function AcaoPrincipal() {
  const pathname = usePathname();
  if (pathname === "/vendas/nova") return null;
  return (
    <Link
      href="/vendas/nova"
      className="bg-primary text-primary-foreground hover:bg-primary/90 hidden h-11 shrink-0 items-center gap-2 rounded-lg px-4 text-base font-semibold lg:inline-flex"
    >
      <Plus aria-hidden="true" className="size-5" />
      Nova venda
    </Link>
  );
}
