import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { atualizarCliente } from "../../actions";
import { ClienteForm } from "../../cliente-form";

export const metadata = { title: "Editar cliente" };

export default async function EditarClientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: cliente } = await supabase
    .from("fiado_clientes")
    .select("id, nome, sobrenome, referencia, telefone, limite_credito")
    .eq("id", id)
    .single();

  if (!cliente) notFound();

  const action = atualizarCliente.bind(null, cliente.id as string);

  return (
    <section className="minimal:max-sm:gap-4 moderno:gap-3.5 flex flex-col gap-6">
      <header>
        {/* Só no Moderno: o caminho de volta, como no protótipo. */}
        <Link
          href={`/clientes/${id}`}
          className="text-muted-foreground hover:text-foreground moderno:inline-flex hidden min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold"
        >
          <ArrowLeft aria-hidden="true" className="size-[1.125rem]" />
          Cliente
        </Link>
        <h1 className="minimal:max-sm:text-xl text-3xl font-bold tracking-tight">
          Editar cliente
        </h1>
        <p className="minimal:max-sm:text-sm text-muted-foreground mt-1 text-lg">
          Atualize os dados de {cliente.nome as string}.
        </p>
      </header>
      <ClienteForm
        action={action}
        submitLabel="Salvar alterações"
        initialValues={{
          nome: (cliente.nome as string) ?? "",
          sobrenome: (cliente.sobrenome as string | null) ?? "",
          referencia: (cliente.referencia as string | null) ?? "",
          telefone: (cliente.telefone as string | null) ?? "",
          limiteCredito:
            cliente.limite_credito != null
              ? String(cliente.limite_credito)
              : "",
        }}
      />
    </section>
  );
}
