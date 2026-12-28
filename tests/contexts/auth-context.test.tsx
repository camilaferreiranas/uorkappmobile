import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, InteractionManager } from 'react-native';
import { AuthProvider, useAuth } from '../../contexts/auth-context';
import * as api from '../../services/api';
import { sincronizarLocalizacaoUsuario } from '../../services/locationService';
import { removerPushTokenAtual } from '../../services/push-notification-service';
import { limparUsuario, obterUsuario, salvarUsuario } from '../../services/storageService';
import { clearToken, getToken, saveToken } from '../../services/token-storage';
import { tokenValido } from '../helpers/http';

jest.mock('../../services/api', () => {
  class ApiRequestError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  }
  return {
    ApiRequestError,
    getUserProfile: jest.fn(),
    login: jest.fn(),
    loginWithGoogle: jest.fn(),
    updateUserProfile: jest.fn(),
    updateUserAddress: jest.fn(),
    uploadUserProfilePhoto: jest.fn(),
    removeUserProfilePhoto: jest.fn(),
  };
});
jest.mock('../../services/storageService', () => ({
  limparUsuario: jest.fn(async () => undefined),
  obterUsuario: jest.fn(),
  salvarUsuario: jest.fn(async () => undefined),
}));
jest.mock('../../services/token-storage', () => ({
  clearToken: jest.fn(async () => undefined),
  getToken: jest.fn(),
  saveToken: jest.fn(async () => undefined),
}));
jest.mock('../../services/push-notification-service', () => ({ removerPushTokenAtual: jest.fn() }));
jest.mock('../../services/locationService', () => ({
  sincronizarLocalizacaoUsuario: jest.fn(),
  solicitarOuAbrirConfiguracoesLocalizacao: jest.fn(async () => 'concedida'),
}));

const ana = { id: 1, nome: 'Ana' } as api.UserProfile;
const bia = { id: 2, nome: 'Bia' } as api.UserProfile;
const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

async function montar() {
  const tela = renderHook(() => useAuth(), { wrapper });
  await waitFor(() => expect(tela.result.current.loading).toBe(false));
  await act(async () => undefined);
  return tela;
}

function adiar<T>() {
  let resolver!: (valor: T) => void;
  const promessa = new Promise<T>((r) => (resolver = r));
  return { promessa, resolver };
}

beforeEach(() => {
  // A solicitação de localização só é executada no teste dedicado a ela.
  jest.spyOn(InteractionManager, 'runAfterInteractions').mockReturnValue({ cancel: jest.fn() } as never);
  jest.mocked(getToken).mockResolvedValue(null);
  jest.mocked(obterUsuario).mockResolvedValue(null);
  jest.mocked(api.getUserProfile).mockResolvedValue(ana);
  jest.mocked(api.login).mockResolvedValue({ accessToken: 'novo', expiresIn: 60 });
});

describe('restauração da sessão', () => {
  it.each([null, { accessToken: 'velho', expiresAt: 1 }])('limpa a sessão sem token válido: %j', async (token) => {
    jest.mocked(getToken).mockResolvedValue(token);
    const { result } = await montar();
    expect(result.current.user).toBeNull();
    expect(clearToken).toHaveBeenCalled();
    expect(limparUsuario).toHaveBeenCalled();
  });

  it('substitui o perfil salvo pelo atualizado', async () => {
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    jest.mocked(obterUsuario).mockResolvedValue({ ...ana, nome: 'Antiga' });
    const { result } = await montar();
    expect(result.current.user).toEqual(ana);
    expect(salvarUsuario).toHaveBeenCalledWith(ana);
  });

  it('mantém o perfil salvo em falha temporária', async () => {
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    jest.mocked(obterUsuario).mockResolvedValue(ana);
    jest.mocked(api.getUserProfile).mockRejectedValue(new api.ApiRequestError('Fora do ar', 503));
    const { result } = await montar();
    expect(result.current.user).toEqual(ana);
    expect(clearToken).not.toHaveBeenCalled();
  });

  it.each([401, 403])('encerra a sessão recusada com status %i', async (status) => {
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    jest.mocked(obterUsuario).mockResolvedValue(ana);
    jest.mocked(api.getUserProfile).mockRejectedValue(new api.ApiRequestError('Recusada', status));
    const { result } = await montar();
    expect(result.current.user).toBeNull();
    expect(clearToken).toHaveBeenCalled();
  });

  it('não apaga o token se a leitura do armazenamento falhar', async () => {
    jest.mocked(getToken).mockRejectedValue(new Error('cofre bloqueado'));
    await montar();
    expect(clearToken).not.toHaveBeenCalled();
  });
});

describe('login', () => {
  it('salva token e perfil', async () => {
    const { result } = await montar();
    await act(() => result.current.login('ana@example.com', 'segredo123'));
    expect(api.login).toHaveBeenCalledWith({ email: 'ana@example.com', senha: 'segredo123' });
    expect(saveToken).toHaveBeenCalledWith('novo', 60);
    expect(result.current).toMatchObject({ user: ana, loading: false });
  });

  it('entra com Google', async () => {
    jest.mocked(api.loginWithGoogle).mockResolvedValue({ accessToken: 'g', expiresIn: 1 });
    const { result } = await montar();
    await act(() => result.current.loginWithGoogle({ googleId: '1', email: 'a', nome: 'A', sobrenome: '' }));
    expect(saveToken).toHaveBeenCalledWith('g', 1);
    expect(result.current.user).toEqual(ana);
  });

  it.each([
    ['credenciais', () => jest.mocked(api.login).mockRejectedValue(new Error('falhou'))],
    ['perfil', () => jest.mocked(api.getUserProfile).mockRejectedValue(new Error('falhou'))],
  ])('não deixa sessão parcial se falhar: %s', async (_caso, preparar) => {
    preparar();
    const { result } = await montar();
    await act(() => expect(result.current.login('a', 'b')).rejects.toThrow('falhou'));
    expect(saveToken).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ user: null, loading: false });
  });

  it('ignora a resposta que chega depois do logout', async () => {
    const perfil = adiar<api.UserProfile>();
    jest.mocked(api.getUserProfile).mockReturnValue(perfil.promessa);
    const { result } = await montar();

    await act(async () => {
      const login = result.current.login('a', 'b');
      const rejeicao = expect(login).rejects.toThrow('Autenticação cancelada.');
      await result.current.logout();
      perfil.resolver(ana);
      await rejeicao;
    });

    expect(result.current.user).toBeNull();
    expect(saveToken).not.toHaveBeenCalled();
  });
});

describe('logout', () => {
  it.each([
    ['com sucesso', async () => undefined],
    ['mesmo se a rede falhar', async () => Promise.reject(new Error('offline'))],
  ])('limpa a sessão local %s', async (_caso, remover) => {
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    jest.mocked(removerPushTokenAtual).mockImplementation(remover);
    const { result } = await montar();
    expect(result.current.user).toEqual(ana);
    await act(() => result.current.logout());
    expect(removerPushTokenAtual).toHaveBeenCalledWith('token-de-teste');
    expect(result.current.user).toBeNull();
    expect(clearToken).toHaveBeenCalled();
    expect(limparUsuario).toHaveBeenCalled();
  });
});

describe('alterações de perfil', () => {
  type Auth = ReturnType<typeof useAuth>;
  const casos: [string, (auth: Auth) => Promise<unknown>, jest.Mock, unknown[]][] = [
    ['dados', (a) => a.updateProfile({ nome: 'B' } as never), api.updateUserProfile as jest.Mock, [{ nome: 'B' }]],
    ['telefone', (a) => a.updatePhone('719'), api.updateUserProfile as jest.Mock, [{ telefone: '719' }]],
    ['endereço', (a) => a.updateAddress({ rua: 'A' } as never), api.updateUserAddress as jest.Mock, [{ rua: 'A' }]],
    ['foto', (a) => a.updatePhoto({ uri: 'x' } as never), api.uploadUserProfilePhoto as jest.Mock, [{ uri: 'x' }]],
    ['remoção da foto', (a) => a.removePhoto(), api.removeUserProfilePhoto as jest.Mock, []],
  ];

  it.each(casos)('atualiza %s', async (_caso, executar, requisicao, argumentos) => {
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    requisicao.mockResolvedValue(bia);
    const { result } = await montar();
    await act(async () => void (await executar(result.current)));
    expect(requisicao).toHaveBeenCalledWith('token-de-teste', ...argumentos);
    expect(result.current.user).toEqual(bia);
    expect(salvarUsuario).toHaveBeenLastCalledWith(bia);
  });

  it.each(casos)('exige sessão para atualizar %s', async (_caso, executar, requisicao) => {
    const { result } = await montar();
    await expect(executar(result.current)).rejects.toThrow('Sessão expirada');
    expect(requisicao).not.toHaveBeenCalled();
  });
});

describe('localização', () => {
  afterEach(() => jest.useRealTimers());

  it.each([[true, 0], [false, 1]])('autorizada=%p mostra %i aviso(s)', async (autorizada, avisos) => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.mocked(InteractionManager.runAfterInteractions).mockImplementation(((tarefa: () => void) => {
      tarefa();
      return { cancel: jest.fn() };
    }) as never);
    jest.mocked(sincronizarLocalizacaoUsuario).mockResolvedValue(autorizada);
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    jest.useFakeTimers();

    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => undefined); // restaura a sessão e agenda a solicitação
    await act(() => jest.advanceTimersByTimeAsync(300));

    expect(result.current.localizacaoAutorizada).toBe(autorizada);
    expect(alerta).toHaveBeenCalledTimes(avisos);

    if (!autorizada) {
      const ativar = alerta.mock.calls[0][2]![1];
      await act(async () => ativar.onPress!());
      expect(result.current.localizacaoAutorizada).toBe(true);
    }
  });
});

it('exige o AuthProvider', () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => renderHook(() => useAuth())).toThrow('dentro de um AuthProvider');
  jest.mocked(console.error).mockRestore();
});
