export const API = 'https://api.example.test';

export const tokenValido = () => ({
  accessToken: 'token-de-teste',
  expiresAt: Date.now() + 60_000,
});

const fetchMock = () => global.fetch as jest.Mock;

/** Enfileira a próxima resposta do fetch. */
export function responder(corpo: unknown, status = 200) {
  fetchMock().mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: async () => corpo,
  });
}

/** Resposta cujo corpo não é JSON (ex.: página de erro do proxy). */
export function responderSemJson(status: number) {
  fetchMock().mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      throw new SyntaxError('JSON inválido');
    },
  });
}

export function chamada(indice = 0) {
  const [url, options = {}] = fetchMock().mock.calls[indice];
  return {
    url: url as string,
    metodo: (options.method ?? 'GET') as string,
    headers: (options.headers ?? {}) as Record<string, string>,
    signal: options.signal as AbortSignal | undefined,
    corpoBruto: options.body,
    json: typeof options.body === 'string' ? JSON.parse(options.body) : undefined,
  };
}

/** FormData inspecionável: o do Node não aceita os arquivos { uri, name, type } do React Native. */
export class FormDataFalso {
  campos: Record<string, unknown[]> = {};
  append(nome: string, valor: unknown) {
    (this.campos[nome] ??= []).push(valor);
  }
}

export function usarFormDataFalso() {
  const original = global.FormData;
  beforeAll(() => {
    global.FormData = FormDataFalso as unknown as typeof FormData;
  });
  afterAll(() => {
    global.FormData = original;
  });
}
