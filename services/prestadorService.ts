import { API_URL } from "./api_url";
import { validarConteudoPublico } from "../utils/content-moderation";
import {
  obterLocalizacaoAtual,
  sincronizarLocalizacaoParaBusca,
} from "./locationService";
import { getToken } from "./token-storage";

export interface Prestador {
  id: number;
  nome: string;
  fotoPerfilUrl: string | null;
  categorias: string[];
  mediaAvaliacoes: number;
  distanciaKm: number | null;
}

export interface PaginaPrestadores {
  content: Prestador[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface LocalizacaoPrestador {
  latitude: number;
  longitude: number;
  atualizadaEm: string;
}

export interface CadastroPrestadorPayload {
  descricao: string;
  categoriasIds: number[];
  endereco: {
    cep: string;
    rua: string;
    numero: string;
    bairro: string;
    cidade: string;
    estado: string;
  };
}

export async function verificarCadastroPrestador(): Promise<boolean> {
  const storedToken = await getToken();

  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(`${API_URL}/prestadores/me/status`, {
    headers: {
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
  });
  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      json?.erros?.[0] ??
      json?.message ??
      "Não foi possível verificar o cadastro profissional."
    );
  }

  return json.data === true;
}

export async function cadastrarPrestador(
  payload: CadastroPrestadorPayload
): Promise<void> {
  validarConteudoPublico([
    { nome: "descrição profissional", valor: payload.descricao },
  ]);

  const storedToken = await getToken();
  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(`${API_URL}/prestadores`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.erros?.[0] ??
        json?.message ??
        "Não foi possível concluir o cadastro profissional."
    );
  }
}

async function buscarPaginaPrestadores(url: string): Promise<PaginaPrestadores> {
  const storedToken = await getToken();

  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      json?.erros?.[0] ??
      json?.message ??
      `Erro ao buscar prestadores: ${response.status}`
    );
  }

  const data = json?.data;
  return {
    content: Array.isArray(data?.content) ? data.content : [],
    page: Number(data?.page ?? 0),
    size: Number(data?.size ?? 0),
    totalElements: Number(data?.totalElements ?? 0),
    totalPages: Number(data?.totalPages ?? 0),
    first: data?.first !== false,
    last: data?.last !== false,
  };
}

async function buscarPrestadores(url: string): Promise<Prestador[]> {
  return (await buscarPaginaPrestadores(url)).content;
}

export async function buscarPrestadoresProximos(): Promise<Prestador[]> {
  return (await buscarPaginaPrestadoresProximos(0, 4)).content;
}

export async function buscarPaginaPrestadoresProximos(
  page = 0,
  size = 10,
  avaliacaoMinima?: number | null
): Promise<PaginaPrestadores> {
  const usarLocalizacao = await tentarSincronizarLocalizacao();

  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
    usarLocalizacao: String(usarLocalizacao),
  });

  if (avaliacaoMinima != null) {
    params.set("avaliacaoMinima", String(avaliacaoMinima));
  }

  return buscarPaginaPrestadores(
    `${API_URL}/prestadores?${params.toString()}`
  );
}

export async function buscarPrestadoresCategoria(
  categoriaId: number,
  avaliacaoMinima?: number | null
): Promise<Prestador[]> {
  const usarLocalizacao = await tentarSincronizarLocalizacao();
  const params = new URLSearchParams({
    categoriaId: String(categoriaId),
    page: "0",
    size: "30",
    usarLocalizacao: String(usarLocalizacao),
  });

  if (avaliacaoMinima != null) {
    params.set("avaliacaoMinima", String(avaliacaoMinima));
  }

  return buscarPrestadores(`${API_URL}/prestadores?${params.toString()}`);
}

export async function buscarPrestadoresPorTermo(
  busca: string,
  page = 0,
  size = 30
): Promise<PaginaPrestadores> {
  const usarLocalizacao = await tentarSincronizarLocalizacao();
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
    usarLocalizacao: String(usarLocalizacao),
  });
  const termo = busca.trim();

  if (termo) {
    params.set("busca", termo);
  }

  return buscarPaginaPrestadores(
    `${API_URL}/prestadores?${params.toString()}`
  );
}

async function tentarSincronizarLocalizacao(): Promise<boolean> {
  return sincronizarLocalizacaoParaBusca();
}

export async function atualizarLocalizacaoPrestador(): Promise<LocalizacaoPrestador> {
  const [localizacao, storedToken] = await Promise.all([
    obterLocalizacaoAtual(),
    getToken(),
  ]);

  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  if (!localizacao) {
    throw new Error(
      "Permita o acesso à localização para aparecer para clientes próximos."
    );
  }

  const response = await fetch(`${API_URL}/prestadores/localizacao`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
    body: JSON.stringify(localizacao),
  });
  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      json?.erros?.[0] ??
      json?.message ??
      "Não foi possível atualizar a localização profissional."
    );
  }

  return json.data;
}

// ---- Perfil do prestador ----

export interface ServicoPrestador {
  id: number | null;
  personalizado: boolean;
  titulo: string;
  descricao: string;
  valorMedio: number;
  avaliacao: number;
}

export interface PerfilPrestador {
  id: number;
  nome: string;
  fotoPerfilUrl: string | null;
  descricao: string;
  categorias: string[];
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  dataCriacao: string;
  notaMedia: number;
  totalAvaliacoes: number;
  percentualConclusao: number;
  totalGanho: number;
  telefone: string | null;
  email: string;
  servicos: ServicoPrestador[];
}

async function carregarPerfilPrestador(url: string): Promise<PerfilPrestador> {
  try {
    const storedToken = await getToken();

    if (!storedToken || storedToken.expiresAt <= Date.now()) {
      throw new Error("Sessão expirada. Entre novamente.");
    }

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${storedToken.accessToken}`,
      },
    });


    const json = await response.json().catch(() => null);

    if (!response.ok || !json?.success) {
      throw new Error(
        json?.erros?.[0] ??
        json?.message ??
        "Não foi possível carregar o perfil profissional."
      );
    }

    return json.data;

  } catch (error) {
    console.error("Erro ao buscar perfil do prestador:", error);
    throw error;
  }
}

export async function buscarPerfilPrestador(prestadorId: number): Promise<PerfilPrestador> {
  return carregarPerfilPrestador(`${API_URL}/prestadores/${prestadorId}/perfil`);
}

export async function buscarMeuPerfilPrestador(): Promise<PerfilPrestador> {
  return carregarPerfilPrestador(`${API_URL}/prestadores/me/perfil`);
}

export async function atualizarCategoriasPrestador(
  categoriasIds: number[]
): Promise<string[]> {
  if (
    categoriasIds.length === 0 ||
    categoriasIds.some((id) => !Number.isSafeInteger(id) || id <= 0)
  ) {
    throw new Error("Selecione uma categoria válida.");
  }

  const storedToken = await getToken();
  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(`${API_URL}/prestadores/me/categorias`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
    body: JSON.stringify({ categoriasIds }),
  });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.erros?.[0] ??
        json?.message ??
        "Não foi possível atualizar a categoria profissional."
    );
  }

  return Array.isArray(json.data) ? json.data : [];
}

export interface AtualizarPerfilPrestadorPayload {
  descricao: string;
  categoriasIds: number[];
}

export async function atualizarPerfilPrestador(
  payload: AtualizarPerfilPrestadorPayload
): Promise<PerfilPrestador> {
  const descricao = payload.descricao.trim();
  if (!descricao) {
    throw new Error("Informe uma descrição profissional.");
  }
  if (descricao.length > 500) {
    throw new Error("A descrição profissional deve ter no máximo 500 caracteres.");
  }
  if (
    payload.categoriasIds.length === 0 ||
    payload.categoriasIds.some((id) => !Number.isSafeInteger(id) || id <= 0)
  ) {
    throw new Error("Selecione uma categoria válida.");
  }

  validarConteudoPublico([
    { nome: "descrição profissional", valor: descricao },
  ]);

  const storedToken = await getToken();
  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(`${API_URL}/prestadores/me/perfil`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
    body: JSON.stringify({
      descricao,
      categoriasIds: payload.categoriasIds,
    }),
  });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.erros?.[0] ??
        json?.message ??
        "Não foi possível atualizar o perfil profissional."
    );
  }

  return json.data;
}

export interface AdicionarServicoPrestadorPayload {
  titulo: string;
  descricao: string;
  valor: number;
}

function validarServicoPrestadorPayload(
  payload: AdicionarServicoPrestadorPayload
): AdicionarServicoPrestadorPayload {
  const titulo = payload.titulo.trim();
  const descricao = payload.descricao.trim();
  const valor = payload.valor;

  if (!titulo) {
    throw new Error("Informe o título do serviço.");
  }
  if (!descricao) {
    throw new Error("Informe uma descrição do serviço.");
  }
  if (titulo.length > 80) {
    throw new Error("O título deve ter no máximo 80 caracteres.");
  }
  if (descricao.length > 300) {
    throw new Error("A descrição deve ter no máximo 300 caracteres.");
  }
  if (!Number.isFinite(valor) || valor < 0 || valor > 99999999.99) {
    throw new Error("Informe um valor válido para o serviço.");
  }

  validarConteudoPublico([
    { nome: "título do serviço", valor: titulo },
    { nome: "descrição do serviço", valor: descricao },
  ]);

  return { titulo, descricao, valor };
}

export async function adicionarServicoPrestador(
  payload: AdicionarServicoPrestadorPayload
): Promise<ServicoPrestador> {
  const dados = validarServicoPrestadorPayload(payload);

  const storedToken = await getToken();
  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(`${API_URL}/prestadores/me/servicos`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedToken.accessToken}`,
    },
    body: JSON.stringify(dados),
  });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.erros?.[0] ??
        json?.message ??
        "Não foi possível adicionar o serviço."
    );
  }

  return json.data;
}

export async function atualizarServicoPrestador(
  servicoId: number,
  payload: AdicionarServicoPrestadorPayload
): Promise<ServicoPrestador> {
  if (!Number.isSafeInteger(servicoId) || servicoId <= 0) {
    throw new Error("Serviço inválido.");
  }

  const dados = validarServicoPrestadorPayload(payload);
  const storedToken = await getToken();
  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(
    `${API_URL}/prestadores/me/servicos/${servicoId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${storedToken.accessToken}`,
      },
      body: JSON.stringify(dados),
    }
  );
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.erros?.[0] ??
        json?.message ??
        "Não foi possível atualizar o serviço."
    );
  }

  return json.data;
}

export async function excluirServicoPrestador(servicoId: number): Promise<void> {
  if (!Number.isSafeInteger(servicoId) || servicoId <= 0) {
    throw new Error("Serviço inválido.");
  }

  const storedToken = await getToken();
  if (!storedToken || storedToken.expiresAt <= Date.now()) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(
    `${API_URL}/prestadores/me/servicos/${servicoId}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${storedToken.accessToken}`,
      },
    }
  );
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.erros?.[0] ??
        json?.message ??
        "Não foi possível excluir o serviço."
    );
  }
}
