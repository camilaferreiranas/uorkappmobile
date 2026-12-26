import { chamada, responder, tokenValido } from '../helpers/http';

const mockMessaging = {
  getMessaging: jest.fn(() => 'messaging'),
  getToken: jest.fn(),
  deleteToken: jest.fn(),
  getInitialNotification: jest.fn(),
  onMessage: jest.fn(),
  onNotificationOpenedApp: jest.fn(),
  onTokenRefresh: jest.fn(),
};
const mockNotifee = {
  createChannel: jest.fn(),
  displayNotification: jest.fn(),
  getInitialNotification: jest.fn(),
  onForegroundEvent: jest.fn(),
};
const mockCofre = new Map<string, string>();
const mockGetToken = jest.fn();
jest.mock('@react-native-firebase/messaging', () => mockMessaging);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: mockNotifee,
  AndroidImportance: { HIGH: 4 },
  EventType: { PRESS: 1, DISMISSED: 0 },
}));
jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(async (c: string, v: string) => void mockCofre.set(c, v)),
  getItemAsync: jest.fn(async (c: string) => mockCofre.get(c) ?? null),
  deleteItemAsync: jest.fn(async (c: string) => void mockCofre.delete(c)),
}));
jest.mock('../../services/token-storage', () => ({ getToken: () => mockGetToken() }));

const CHAVE = 'uork_fcm_push_token';
let push: typeof import('../../services/push-notification-service');
let RN: typeof import('react-native');

beforeEach(() => {
  jest.resetModules();
  RN = require('react-native');
  jest.replaceProperty(RN.Platform, 'OS', 'android');
  Object.defineProperty(RN.Platform, 'Version', { configurable: true, get: () => 34 });
  jest.spyOn(RN.PermissionsAndroid, 'request').mockResolvedValue('granted');
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  // Extensão explícita: sem ela o Jest carregaria a versão .ios.ts.
  push = require('../../services/push-notification-service.ts');

  mockCofre.clear();
  mockGetToken.mockResolvedValue(tokenValido());
  mockMessaging.getToken.mockResolvedValue('fcm-1');
  mockMessaging.deleteToken.mockResolvedValue(undefined);
  mockMessaging.getInitialNotification.mockResolvedValue(null);
  mockNotifee.getInitialNotification.mockResolvedValue(null);
  mockNotifee.createChannel.mockResolvedValue('propostas');
});

it('registra o aparelho no backend', async () => {
  responder(null);
  await expect(push.registrarPushTokenAtual()).resolves.toBe('fcm-1');
  expect(chamada()).toMatchObject({ metodo: 'POST', json: { token: 'fcm-1' } });
  expect(mockCofre.get(CHAVE)).toBe('fcm-1');
});

it('não registra se a permissão for recusada', async () => {
  jest.mocked(RN.PermissionsAndroid.request).mockResolvedValue('denied');
  await expect(push.registrarPushTokenAtual()).resolves.toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it('não guarda o token se o backend recusar', async () => {
  responder(null, 500);
  await expect(push.registrarPushTokenAtual()).rejects.toThrow('notificações do aparelho');
  expect(mockCofre.size).toBe(0);
});

it('remove o aparelho com o token de acesso informado', async () => {
  mockCofre.set(CHAVE, 'fcm-1');
  responder(null);
  await push.removerPushTokenAtual('acesso');
  expect(chamada()).toMatchObject({ metodo: 'DELETE', headers: { Authorization: 'Bearer acesso' } });
  expect(mockCofre.size).toBe(0);
});

it('limpa o token local mesmo se a remoção no backend falhar', async () => {
  mockCofre.set(CHAVE, 'fcm-1');
  responder(null, 500);
  await expect(push.removerPushTokenAtual('acesso')).rejects.toThrow();
  expect(mockMessaging.deleteToken).toHaveBeenCalled();
  expect(mockCofre.size).toBe(0);
});

it('mostra a mensagem recebida em primeiro plano', async () => {
  push.observarMensagemPushEmPrimeiroPlano();
  await mockMessaging.onMessage.mock.calls[0][1]({ notification: { body: 'Oi' }, data: { tipo: 'X' } });
  expect(mockNotifee.displayNotification).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Uork', body: 'Oi', data: { tipo: 'X' } })
  );
});

it('repassa toques do Firebase e do Notifee e cancela os dois', () => {
  const removerFirebase = jest.fn();
  const removerNotifee = jest.fn();
  mockMessaging.onNotificationOpenedApp.mockReturnValue(removerFirebase);
  mockNotifee.onForegroundEvent.mockReturnValue(removerNotifee);
  const aoTocar = jest.fn();
  const inscricao = push.observarToqueEmPush(aoTocar);

  mockMessaging.onNotificationOpenedApp.mock.calls[0][1]({ data: { a: 1 } });
  mockNotifee.onForegroundEvent.mock.calls[0][0]({ type: 1, detail: { notification: { data: { b: 2 } } } });
  mockNotifee.onForegroundEvent.mock.calls[0][0]({ type: 0, detail: {} });
  expect(aoTocar.mock.calls).toEqual([[{ a: 1 }], [{ b: 2 }]]);

  inscricao.remove();
  expect(removerFirebase).toHaveBeenCalled();
  expect(removerNotifee).toHaveBeenCalled();
});

it('consome uma única vez o toque que abriu o app', async () => {
  const aoTocar = jest.fn();
  mockMessaging.getInitialNotification.mockResolvedValue({ data: { a: 1 } });
  mockNotifee.getInitialNotification.mockResolvedValue({ notification: { data: { b: 2 } } });
  await push.consumirUltimoToqueEmPush(aoTocar);
  expect(aoTocar.mock.calls).toEqual([[{ a: 1 }]]);
});

it('fica inativo fora do Android', async () => {
  jest.replaceProperty(RN.Platform, 'OS', 'ios');
  await expect(push.registrarPushTokenAtual()).resolves.toBeNull();
  await push.removerPushTokenAtual();
  expect(fetch).not.toHaveBeenCalled();
  expect(mockMessaging.getToken).not.toHaveBeenCalled();
});
