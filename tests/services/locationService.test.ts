import { API, chamada, responder, tokenValido } from '../helpers/http';

const mockLocation = {
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  Accuracy: { Low: 2 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
};
const mockStorage = { getItem: jest.fn(), setItem: jest.fn() };
const mockGetToken = jest.fn();
jest.mock('expo-location', () => mockLocation);
jest.mock('@react-native-async-storage/async-storage', () => mockStorage);
jest.mock('../../services/token-storage', () => ({ getToken: () => mockGetToken() }));

const concedida = { status: 'granted', canAskAgain: true };
const negada = { status: 'denied', canAskAgain: true };
const pontoCapturado = { latitude: -12.91234, longitude: -38.49876 };
const ponto = { latitude: -12.90625, longitude: -38.5 };

// O serviço guarda a última sincronização em memória; cada teste usa um módulo novo.
let servico: typeof import('../../services/locationService');
let abrirConfiguracoes: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetModules();
  servico = require('../../services/locationService');
  abrirConfiguracoes = jest
    .spyOn(require('react-native').Linking, 'openSettings')
    .mockResolvedValue(undefined);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockLocation.getForegroundPermissionsAsync.mockResolvedValue(concedida);
  mockLocation.requestForegroundPermissionsAsync.mockResolvedValue(negada);
  mockLocation.getCurrentPositionAsync.mockResolvedValue({ coords: pontoCapturado });
  mockLocation.reverseGeocodeAsync.mockResolvedValue([]);
  mockStorage.getItem.mockResolvedValue(null);
  mockStorage.setItem.mockResolvedValue(undefined);
  mockGetToken.mockImplementation(async () => tokenValido());
});
afterEach(() => jest.useRealTimers());

describe('obterLocalizacaoAtual', () => {
  it('captura com baixa precisão e guarda apenas a posição aproximada', async () => {
    await expect(servico.obterLocalizacaoAtual()).resolves.toEqual(ponto);
    expect(mockLocation.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 2, mayShowUserSettingsDialog: false });
    expect(mockStorage.getItem).toHaveBeenCalledWith('ultima_localizacao_aproximada');
    expect(JSON.parse(mockStorage.setItem.mock.calls[0][1])).toEqual({ ...ponto, capturadaEm: Date.now() });
  });

  it('pede apenas permissão aproximada no Android', async () => {
    const { Platform, PermissionsAndroid } = require('react-native') as typeof import('react-native');
    const plataforma = jest.replaceProperty(Platform, 'OS', 'android');
    const pedir = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    try {
      mockLocation.getForegroundPermissionsAsync.mockResolvedValue(negada);
      await expect(servico.obterLocalizacaoAtual()).resolves.toEqual(ponto);
      expect(pedir).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION);
      expect(mockLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    } finally {
      pedir.mockRestore();
      plataforma.restore();
    }
  });

  it('devolve null sem permissão', async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue(negada);
    await expect(servico.obterLocalizacaoAtual()).resolves.toBeNull();
    expect(mockLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('reaproveita posição com menos de 15 minutos', async () => {
    mockStorage.getItem.mockResolvedValue(
      JSON.stringify({ latitude: 1, longitude: 2, capturadaEm: Date.now() - 14 * 60_000 })
    );
    await expect(servico.obterLocalizacaoAtual()).resolves.toEqual({ latitude: 1, longitude: 2 });
    expect(mockLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['antiga', () => JSON.stringify({ latitude: 1, longitude: 2, capturadaEm: Date.now() - 15 * 60_000 })],
    ['fora do intervalo', () => JSON.stringify({ latitude: 91, longitude: 2, capturadaEm: Date.now() })],
    ['corrompida', () => '{'],
  ])('ignora posição salva %s', async (_caso, salva) => {
    mockStorage.getItem.mockResolvedValue(salva());
    await expect(servico.obterLocalizacaoAtual()).resolves.toEqual(ponto);
  });

  it('devolve null se o GPS falhar', async () => {
    mockLocation.getCurrentPositionAsync.mockRejectedValue(new Error('GPS'));
    await expect(servico.obterLocalizacaoAtual()).resolves.toBeNull();
  });
});

describe('obterLocalizacaoDetalhadaAtual', () => {
  it('sugere só a região, sem afirmar rua, número ou CEP', async () => {
    mockLocation.reverseGeocodeAsync.mockResolvedValue([
      { street: 'Rua A', streetNumber: '7', district: 'Rio Vermelho', city: 'Salvador', region: 'BA', postalCode: '41950-320' },
    ]);
    await expect(servico.obterLocalizacaoDetalhadaAtual()).resolves.toEqual({
      ...ponto, descricao: 'Rio Vermelho, Salvador, BA',
    });
  });

  it('não usa coordenadas como se fossem endereço quando a consulta falha', async () => {
    await expect(servico.obterLocalizacaoDetalhadaAtual()).resolves.toBeNull();
    mockLocation.reverseGeocodeAsync.mockRejectedValue(new Error('offline'));
    await expect(servico.obterLocalizacaoDetalhadaAtual()).resolves.toBeNull();
  });
});

describe('sincronizarLocalizacaoUsuario', () => {
  it('envia a posição e evita repetir por 5 minutos', async () => {
    responder({});
    await expect(servico.sincronizarLocalizacaoUsuario()).resolves.toBe(true);
    await expect(servico.sincronizarLocalizacaoUsuario()).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(chamada()).toMatchObject({ url: `${API}/localizacoes/me`, metodo: 'PUT', json: ponto });

    responder({});
    jest.advanceTimersByTime(5 * 60_000);
    await servico.sincronizarLocalizacaoUsuario();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('repete quando forçada e compartilha chamadas simultâneas', async () => {
    responder({});
    await Promise.all([servico.sincronizarLocalizacaoUsuario(), servico.sincronizarLocalizacaoUsuario()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    responder({});
    await servico.sincronizarLocalizacaoUsuario(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('propaga o erro e permite tentar de novo', async () => {
    responder({ message: 'Indisponível' }, 503);
    await expect(servico.sincronizarLocalizacaoUsuario()).rejects.toThrow('Indisponível');
    responder({});
    await expect(servico.sincronizarLocalizacaoUsuario()).resolves.toBe(true);
  });

  it('exige sessão válida', async () => {
    mockGetToken.mockResolvedValue(null);
    await expect(servico.sincronizarLocalizacaoUsuario()).rejects.toThrow('Sessão expirada');
  });
});

describe('sincronizarLocalizacaoParaBusca', () => {
  it('sincroniza quando já existe permissão', async () => {
    responder({});
    await expect(servico.sincronizarLocalizacaoParaBusca()).resolves.toBe(true);
  });

  it('não pede permissão durante a busca', async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue(negada);
    await expect(servico.sincronizarLocalizacaoParaBusca()).resolves.toBe(false);
    expect(mockLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('desiste se a verificação de permissão travar', async () => {
    mockLocation.getForegroundPermissionsAsync.mockReturnValue(new Promise(() => undefined));
    const resultado = servico.sincronizarLocalizacaoParaBusca();
    await jest.advanceTimersByTimeAsync(1500);
    await expect(resultado).resolves.toBe(false);
  });

  it('desiste se a sincronização travar', async () => {
    jest.mocked(fetch).mockReturnValue(new Promise(() => undefined));
    const resultado = servico.sincronizarLocalizacaoParaBusca();
    await jest.advanceTimersByTimeAsync(6000);
    await expect(resultado).resolves.toBe(false);
  });

  it('não interrompe a busca em caso de erro', async () => {
    responder({}, 500);
    await expect(servico.sincronizarLocalizacaoParaBusca()).resolves.toBe(false);
  });
});

describe('solicitarOuAbrirConfiguracoesLocalizacao', () => {
  it('sincroniza se já autorizada', async () => {
    responder({});
    await expect(servico.solicitarOuAbrirConfiguracoesLocalizacao()).resolves.toBe('concedida');
  });

  it('abre as configurações quando não pode mais perguntar', async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: false });
    await expect(servico.solicitarOuAbrirConfiguracoesLocalizacao()).resolves.toBe('configuracoes');
    expect(abrirConfiguracoes).toHaveBeenCalled();
  });

  it('respeita a recusa e trata falhas como negada', async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue(negada);
    await expect(servico.solicitarOuAbrirConfiguracoesLocalizacao()).resolves.toBe('negada');
    mockLocation.getForegroundPermissionsAsync.mockRejectedValue(new Error('x'));
    await expect(servico.solicitarOuAbrirConfiguracoesLocalizacao()).resolves.toBe('negada');
  });
});
