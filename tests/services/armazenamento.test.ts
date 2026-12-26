import * as SecureStore from 'expo-secure-store';
import { limparUsuario, obterUsuario, salvarUsuario } from '../../services/storageService';
import { clearToken, getToken, isTokenValid, saveToken } from '../../services/token-storage';

const mockCofre = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 0,
  setItemAsync: jest.fn(async (chave: string, valor: string) => void mockCofre.set(chave, valor)),
  getItemAsync: jest.fn(async (chave: string) => mockCofre.get(chave) ?? null),
  deleteItemAsync: jest.fn(async (chave: string) => void mockCofre.delete(chave)),
}));
const mockAsync = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(async (chave: string, valor: string) => void mockAsync.set(chave, valor)),
  getItem: jest.fn(async (chave: string) => mockAsync.get(chave) ?? null),
  removeItem: jest.fn(async (chave: string) => void mockAsync.delete(chave)),
}));

const AGORA = new Date('2026-01-01T00:00:00Z').getTime();
const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;

beforeEach(() => {
  mockCofre.clear();
  mockAsync.clear();
  jest.spyOn(Date, 'now').mockReturnValue(AGORA);
});
afterEach(() => jest.mocked(Date.now).mockRestore());

describe('token', () => {
  it('prioriza a validade do JWT', async () => {
    const token = jwt({ exp: AGORA / 1000 + 60, nome: 'José?>' });
    await saveToken(token, 999);
    await expect(getToken()).resolves.toEqual({ accessToken: token, expiresAt: AGORA + 60_000 });
  });

  it.each([
    ['segundos', 3600, 3_600_000],
    ['milissegundos', 864_000_000, 864_000_000],
    ['valor inválido (30 dias)', NaN, 30 * 24 * 3_600_000],
  ])('calcula a validade de token opaco em %s', async (_caso, expiresIn, duracao) => {
    await saveToken('opaco', expiresIn);
    await expect(getToken()).resolves.toMatchObject({ expiresAt: AGORA + duracao });
  });

  it('divide e recompõe tokens maiores que o limite do SecureStore', async () => {
    const longo = 'abc'.repeat(1500);
    await saveToken(longo, 60);
    expect(Math.max(...[...mockCofre.values()].map((v) => v.length))).toBeLessThanOrEqual(1800);
    await expect(getToken()).resolves.toMatchObject({ accessToken: longo });
  });

  it('usa o token curto depois de substituir um longo', async () => {
    await saveToken('x'.repeat(4000), 60);
    await saveToken('curto', 60);
    await expect(getToken()).resolves.toMatchObject({ accessToken: 'curto' });
  });

  it('considera ausente o token com parte perdida', async () => {
    await saveToken('x'.repeat(4000), 60);
    await SecureStore.deleteItemAsync('auth_access_token.1');
    await expect(getToken()).resolves.toBeNull();
  });

  it('limpa todas as partes', async () => {
    await saveToken('x'.repeat(4000), 60);
    await clearToken();
    expect(mockCofre.size).toBe(0);
  });

  it('descarta validade corrompida', async () => {
    await saveToken('abc', 60);
    mockCofre.set('auth_expires_at', 'xyz');
    await expect(getToken()).resolves.toBeNull();
    expect(mockCofre.size).toBe(0);
  });

  it('informa se o token está válido', async () => {
    await expect(isTokenValid()).resolves.toBe(false);
    await saveToken('abc', 60);
    await expect(isTokenValid()).resolves.toBe(true);
    jest.mocked(Date.now).mockReturnValue(AGORA + 60_000);
    await expect(isTokenValid()).resolves.toBe(false);
  });
});

it('salva, lê e limpa o usuário', async () => {
  await expect(obterUsuario()).resolves.toBeNull();
  await salvarUsuario({ id: 1 });
  await expect(obterUsuario()).resolves.toEqual({ id: 1 });
  await limparUsuario();
  await expect(obterUsuario()).resolves.toBeNull();
});
