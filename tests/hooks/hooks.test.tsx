import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useDemandasDisponiveis } from '../../hooks/use-demandas-disponiveis';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { buscarDemandasDisponiveis, type PaginaDemandasDisponiveis } from '../../services/demandaService';
import { responder } from '../helpers/http';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (efeito: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(efeito, [efeito]);
  },
}));
jest.mock('../../services/demandaService', () => ({ buscarDemandasDisponiveis: jest.fn() }));

const mockLoginWithGoogle = jest.fn();
const mockPrompt = jest.fn();
let mockResposta: object | null = null;
jest.mock('../../contexts/auth-context', () => ({ useAuth: () => ({ loginWithGoogle: mockLoginWithGoogle }) }));
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock('expo-auth-session/providers/google', () => ({
  useAuthRequest: () => [null, mockResposta, mockPrompt],
}));

const pagina = (number: number, ids: number[], last: boolean) =>
  ({ number, last, totalPages: 2, totalElements: 3, content: ids.map((id) => ({ id })) }) as PaginaDemandasDisponiveis;

describe('useDemandasDisponiveis', () => {
  const buscar = jest.mocked(buscarDemandasDisponiveis);
  const ids = (r: { current: ReturnType<typeof useDemandasDisponiveis> }) => r.current.demandas.map((d) => d.id);

  async function montar() {
    const tela = renderHook(
      ({ categoria }: { categoria: number | null }) => useDemandasDisponiveis(2, categoria),
      { initialProps: { categoria: null as number | null } }
    );
    await waitFor(() => expect(tela.result.current.carregando).toBe(false));
    return tela;
  }

  it('carrega a próxima página sem duplicar itens', async () => {
    buscar.mockResolvedValueOnce(pagina(0, [1, 2], false)).mockResolvedValueOnce(pagina(1, [2, 3], true));
    const { result } = await montar();
    expect(result.current).toMatchObject({ total: 3, temMais: true });

    await act(async () => result.current.carregarMais());
    expect(ids(result)).toEqual([1, 2, 3]);
    expect(buscar.mock.calls[1][0]).toBe(1);

    await act(async () => result.current.carregarMais());
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it('mostra o erro inicial e permite recarregar', async () => {
    buscar.mockRejectedValueOnce(new Error('Fora do ar')).mockResolvedValueOnce(pagina(0, [1], true));
    const { result } = await montar();
    expect(result.current.erro).toBe('Fora do ar');
    await act(async () => result.current.recarregar());
    expect(result.current.erro).toBe('');
    expect(ids(result)).toEqual([1]);
  });

  it('mantém a lista se a página seguinte falhar', async () => {
    buscar.mockResolvedValueOnce(pagina(0, [1, 2], false)).mockRejectedValueOnce(new Error('Falhou'));
    const { result } = await montar();
    await act(async () => result.current.carregarMais());
    expect(result.current).toMatchObject({ erroMais: 'Falhou', erro: '', carregandoMais: false });
    expect(ids(result)).toEqual([1, 2]);
  });

  it('substitui a lista ao atualizar', async () => {
    buscar.mockResolvedValueOnce(pagina(0, [1], true)).mockResolvedValueOnce(pagina(0, [9], true));
    const { result } = await montar();
    await act(async () => result.current.atualizar());
    expect(ids(result)).toEqual([9]);
  });

  it('cancela a busca anterior ao trocar o filtro e descarta a resposta atrasada', async () => {
    let responderAntiga!: (p: PaginaDemandasDisponiveis) => void;
    buscar
      .mockReturnValueOnce(new Promise((r) => (responderAntiga = r)))
      .mockResolvedValueOnce(pagina(0, [7], true));
    const { result, rerender } = renderHook(
      ({ categoria }: { categoria: number }) => useDemandasDisponiveis(2, categoria),
      { initialProps: { categoria: 1 } }
    );
    await act(async () => rerender({ categoria: 5 }));
    await act(async () => responderAntiga(pagina(0, [1], true)));

    expect(buscar.mock.calls[0][2]!.aborted).toBe(true);
    expect(buscar.mock.calls[1][3]).toBe(5);
    expect(ids(result)).toEqual([7]);
  });
});

describe('useGoogleAuth', () => {
  const sucesso = { type: 'success', authentication: { accessToken: 'g' } };
  const montar = async (resposta: object | null) => {
    mockResposta = resposta;
    const aoEntrar = jest.fn();
    const tela = renderHook(() => useGoogleAuth(aoEntrar));
    await act(async () => undefined);
    return { ...tela, aoEntrar };
  };

  it('usa os dados do Google para entrar', async () => {
    responder({ id: '1', email: 'ana@example.com', given_name: 'Ana', picture: 'foto' });
    const { result, aoEntrar } = await montar(sucesso);
    expect(mockLoginWithGoogle).toHaveBeenCalledWith({
      googleId: '1', email: 'ana@example.com', nome: 'Ana', sobrenome: '', avatarUrl: 'foto',
    });
    expect(aoEntrar).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ loading: false, error: '' });
  });

  it('informa falha ao obter os dados', async () => {
    responder({}, 401);
    const { result, aoEntrar } = await montar(sucesso);
    expect(result.current.error).toBe('Não foi possível obter os dados do Google.');
    expect(aoEntrar).not.toHaveBeenCalled();
  });

  it('informa erro da autenticação e limpa ao tentar de novo', async () => {
    const { result } = await montar({ type: 'error' });
    expect(result.current.error).toBe('Erro ao autenticar com Google. Tente novamente.');
    act(() => result.current.promptAsync());
    expect(result.current.error).toBe('');
    expect(mockPrompt).toHaveBeenCalled();
  });
});
