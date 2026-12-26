import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { NotificationProvider, useNotifications } from '../../contexts/notification-context';
import * as notificacoes from '../../services/notificacaoService';
import { buscarDetalheDemanda } from '../../services/propostaService';
import { observarToqueEmPush } from '../../services/push-notification-service';
import { getToken } from '../../services/token-storage';
import { tokenValido } from '../helpers/http';

const mockRouter = { push: jest.fn() };
let mockUser: object | null;
const mockClientes: any[] = [];

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../contexts/auth-context', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../../services/token-storage', () => ({ getToken: jest.fn() }));
jest.mock('../../services/propostaService', () => ({ buscarDetalheDemanda: jest.fn() }));
jest.mock('../../services/notificacaoService', () => ({
  buscarNotificacoes: jest.fn(),
  buscarNotificacoesCliente: jest.fn(),
  marcarNotificacaoComoLida: jest.fn(),
}));
jest.mock('../../services/push-notification-service', () => ({
  registrarPushTokenAtual: jest.fn(async () => null),
  observarToqueEmPush: jest.fn(() => ({ remove: jest.fn() })),
  observarRenovacaoPushToken: jest.fn(() => jest.fn()),
  observarMensagemPushEmPrimeiroPlano: jest.fn(() => jest.fn()),
  consumirUltimoToqueEmPush: jest.fn(async () => undefined),
}));
jest.mock('@stomp/stompjs', () => ({
  Client: class {
    filas: Record<string, (mensagem: { body: string }) => void> = {};
    activate = jest.fn();
    deactivate = jest.fn(async () => undefined);
    config: any;
    constructor(config: any) {
      this.config = config;
      mockClientes.push(this);
    }
    subscribe(fila: string, aoReceber: (mensagem: { body: string }) => void) {
      this.filas[fila] = aoReceber;
    }
  },
}));

const n = (id: number, lida = false) => ({ id, lida, titulo: `n${id}` }) as notificacoes.Notificacao;
const wrapper = ({ children }: { children: ReactNode }) => (
  <NotificationProvider>{children}</NotificationProvider>
);

async function montar() {
  const tela = renderHook(() => useNotifications(), { wrapper });
  await waitFor(() => expect(mockClientes).toHaveLength(1));
  await act(async () => mockClientes[0].config.onConnect());
  return tela;
}

const receber = (fila: string, corpo: unknown) =>
  act(async () =>
    mockClientes[0].filas[fila]({ body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) })
  );

beforeEach(() => {
  mockUser = { id: 1 };
  mockClientes.length = 0;
  jest.mocked(getToken).mockResolvedValue(tokenValido());
  jest.mocked(notificacoes.buscarNotificacoesCliente).mockResolvedValue({ naoLidas: 1, notificacoes: [n(1), n(2, true)] });
  jest.mocked(notificacoes.buscarNotificacoes).mockResolvedValue({ naoLidas: 0, notificacoes: [] });
});

it('conecta com o token e carrega as listas', async () => {
  const { result } = await montar();
  expect(mockClientes[0].config.connectHeaders.Authorization).toBe('Bearer token-de-teste');
  expect(mockClientes[0].activate).toHaveBeenCalled();
  expect(result.current).toMatchObject({ conectado: true, naoLidasCliente: 1, naoLidasPrestador: 0 });

  await act(async () => mockClientes[0].config.onWebSocketClose());
  expect(result.current.conectado).toBe(false);
});

it('separa as mensagens em tempo real por contexto, sem duplicar', async () => {
  const { result } = await montar();
  await receber('/user/queue/notificacoes', { contexto: 'CLIENTE', notificacao: n(3) });
  await receber('/user/queue/notificacoes/cliente', n(3, true));
  await receber('/user/queue/notificacoes', { contexto: 'PRESTADOR', notificacao: n(4) });
  await receber('/user/queue/notificacoes/prestador', n(5));
  expect(result.current.notificacoesCliente).toEqual([n(3, true), n(1), n(2, true)]);
  expect(result.current.notificacoesPrestador.map((x) => x.id)).toEqual([5, 4]);
});

it('ignora mensagens malformadas', async () => {
  const { result } = await montar();
  await receber('/user/queue/notificacoes', '{');
  await receber('/user/queue/notificacoes', { contexto: 'OUTRO', notificacao: n(9) });
  await receber('/user/queue/notificacoes/cliente', { titulo: 'sem id' });
  expect(result.current.notificacoesCliente).toHaveLength(2);
  expect(result.current.notificacoesPrestador).toHaveLength(0);
});

it('marca como lida apenas no contexto informado', async () => {
  jest.mocked(notificacoes.marcarNotificacaoComoLida).mockResolvedValue(n(1, true));
  const { result } = await montar();
  await act(async () => void (await result.current.marcarComoLida('cliente', 1)));
  expect(result.current.naoLidasCliente).toBe(0);
});

it('limpa os dados e desconecta ao sair', async () => {
  const { result, rerender } = await montar();
  mockUser = null;
  await act(async () => rerender({}));
  expect(mockClientes[0].deactivate).toHaveBeenCalled();
  expect(result.current).toMatchObject({ notificacoesCliente: [], conectado: false });
});

it('não conecta com sessão expirada', async () => {
  jest.mocked(getToken).mockResolvedValue({ accessToken: 'x', expiresAt: 1 });
  renderHook(() => useNotifications(), { wrapper });
  await act(async () => undefined);
  expect(mockClientes).toHaveLength(0);
});

describe('toque em push', () => {
  const tocar = async (data: Record<string, unknown>) => {
    await montar();
    await act(async () => jest.mocked(observarToqueEmPush).mock.calls[0][0](data));
  };

  it.each([
    [{ contexto: 'CLIENTE', tipo: 'CANDIDATURA_RECEBIDA', demandaId: '8' }, { pathname: '/demand-candidates', params: { id: '8' } }],
    [{ contexto: 'CLIENTE', propostaId: '4' }, { pathname: '/client-history', params: { propostaId: '4' } }],
    [{ contexto: 'CLIENTE', propostaId: 'abc' }, '/client-notifications'],
    [{ contexto: 'PRESTADOR' }, '/professional-notifications'],
    [
      { contexto: 'PRESTADOR', tipo: 'CONCLUSAO_NAO_CONFIRMADA', propostaId: '4' },
      { pathname: '/professional-demands', params: { aba: 'recebidas', filtro: 'EM_ANDAMENTO', propostaId: '4' } },
    ],
  ])('%j abre a tela correta', async (data, destino) => {
    await tocar(data);
    expect(mockRouter.push.mock.calls).toEqual([[destino]]);
  });

  it('abre o detalhe da proposta recebida', async () => {
    jest.mocked(buscarDetalheDemanda).mockResolvedValue({
      propostaId: 4, titulo: 'Pintura', urgencia: 'HOJE', localizacao: null, fotoUrl: null,
      nomeCliente: 'Ana', descricao: 'Sala',
    } as never);
    await tocar({ contexto: 'PRESTADOR', propostaId: '4' });
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/demand-details',
      params: expect.objectContaining({ id: '4', urgency: 'Hoje', location: 'Localização não informada', client: 'Ana' }),
    });
  });

  it('abre a lista se o detalhe falhar e ignora contexto desconhecido', async () => {
    jest.mocked(buscarDetalheDemanda).mockRejectedValue(new Error('404'));
    await tocar({ contexto: 'PRESTADOR', propostaId: '4' });
    await act(async () => jest.mocked(observarToqueEmPush).mock.calls[0][0]({ contexto: 'X' }));
    expect(mockRouter.push.mock.calls).toEqual([['/professional-notifications']]);
  });
});
