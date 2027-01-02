import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { criarCliente } from "../actions";
import { ClienteForm } from "../cliente-form";

export const metadata = { title: "Novo cliente" };

export default function NovoClientePage() {
  return (
    <section className="minimal:max-sm:gap-4 moderno:gap-3.5 flex flex-col gap-6">
      <header>
        {/* Só no Moderno: o caminho de volta, como no protótipo. */}
        <Link
          href="/clientes"
          className="text-muted-foreground hover:text-foreground moderno:inline-flex hidden min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold"
        >
          <ArrowLeft aria-hidden="true" className="size-[1.125rem]" />
          Clientes
        </Link>
        <h1 className="minimal:max-sm:text-xl text-3xl font-bold tracking-tight">
          Novo cliente
        </h1>
        <p className="minimal:max-sm:text-sm text-muted-foreground mt-1 text-lg">
          Só o nome é obrigatório — o resto pode preencher depois.
        </p>
      </header>
      <ClienteForm action={criarCliente} submitLabel="Cadastrar cliente" />
    </section>
  );
}
