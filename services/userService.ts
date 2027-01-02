import { API_URL } from "./api_url";
import { getToken } from "./token-storage";


export interface CreateUserPayload {
  nome: string;
  sobrenome: string;
  email: string;
  senha: string;
  documento: string;
  tipoPessoa: 'CPF' | 'CNPJ';
}

export interface Usuario {
  id: number;
  nome: string;
  email: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface ApiErrorResponse {
  erros?: string[];
  message?: string;
}

export async function createUser(payload: CreateUserPayload): Promise<Usuario> {
  const response = await fetch(API_URL + "/usuario", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const json = (await response.json()) as ApiResponse<Usuario> & ApiErrorResponse;

  if (!response.ok) {
    throw new Error(
      json.erros?.[0] ?? json.message ?? "Erro ao criar conta. Tente novamente."
    );
  }

  return json.data;
}

export class ExclusaoContaBloqueada extends Error {}

export type EscopoExclusaoConta = "CLIENTE" | "PRESTADOR";

export async function solicitarExclusaoConta(escopo: EscopoExclusaoConta, senha?: string): Promise<void> {
  const sessao = await getToken();
  if (!sessao || sessao.expiresAt <= Date.now()) {
    throw new Error("Sua sessão expirou. Entre novamente.");
  }
  const response = await fetch(`${API_URL}/usuario/perfil/exclusao/${escopo}`, {
    method: senha === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${sessao.accessToken}`,
      ...(senha === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(senha === undefined ? {} : { body: JSON.stringify({ senha }) }),
  });

  if (response.status === 409) throw new ExclusaoContaBloqueada();
  if (response.status === 204) return;
  const json = (await response.json().catch(() => null)) as ApiErrorResponse | null;
  if (response.status === 401) {
    throw new Error(json?.erros?.[0] ?? "Sua sessão expirou. Entre novamente.");
  }
  throw new Error("Não foi possível excluir a conta agora. Tente novamente.");
}
