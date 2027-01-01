"use server";

import { createClient, obterUsuario } from "@/lib/supabase/server";
import type { ClienteComSaldo } from "@/lib/types/fiado";

/** O que a busca do topo precisa de cada cliente — nada além disso. */
export type ClienteDaBusca = {
  id: string;
  nome: string;
  sobrenome: string | null;
  referencia: string | null;
  saldo: number;
  atrasado: boolean;
};

/**
 * Clientes para o "Buscar tudo" do modo Moderno. Vem a lista inteira, uma vez
 * por abertura, e o filtro roda no aparelho com a mesma regra das outras
 * buscas (`lib/busca.ts`): cada letra digitada responde na hora, sem ir ao
 * servidor. É a mesma lista que o painel já carrega para a busca rápida.
 *
 * Sem entrada do usuário, nada a validar; o RLS limita ao dono da sessão.
 */
export async function clientesParaBusca(): Promise<ClienteDaBusca[]> {
  const supabase = await createClient();
  const user = await obterUsuario();
  if (!user) return [];

  const { data, error } = await supabase.rpc("fiado_clientes_com_saldo");
  if (error || !data) return [];

  return (data as ClienteComSaldo[]).map((c) => ({
    id: c.id,
    nome: c.nome,
    sobrenome: c.sobrenome,
    referencia: c.referencia,
    saldo: Number(c.saldo_devedor),
    atrasado: c.inadimplente,
  }));
}
