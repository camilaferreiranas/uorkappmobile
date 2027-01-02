/** Telas de conta: login, cadastro, recuperação de senha e endereço. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';
import AddressScreen from '../../app/address';
import ForgotPasswordScreen from '../../app/forgot-password';
import LoginScreen from '../../app/login';
import ResetPasswordScreen from '../../app/reset-password';
import SignupScreen from '../../app/signup';
import { getAddressByCep } from '../../services/api';
import { redefinirSenha, solicitarRedefinicaoSenha } from '../../services/senhaService';
import { createUser } from '../../services/userService';

const mockRouter = { replace: jest.fn(), push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
const mockAuth = { user: null as object | null, loading: false, login: jest.fn(), updateAddress: jest.fn() };
let mockParams = {};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (efeito: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(efeito, [efeito]);
  },
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../../contexts/auth-context', () => ({ useAuth: () => mockAuth }));
jest.mock('../../services/api', () => ({ getAddressByCep: jest.fn() }));
jest.mock('../../services/userService', () => ({ createUser: jest.fn() }));
jest.mock('../../services/senhaService', () => ({
  redefinirSenha: jest.fn(),
  solicitarRedefinicaoSenha: jest.fn(),
}));

const digitar = (placeholder: string, texto: string) =>
  fireEvent.changeText(screen.getByPlaceholderText(placeholder), texto);
const tocar = (texto: string) => act(async () => void fireEvent.press(screen.getByText(texto)));

beforeEach(() => {
  mockParams = {};
  mockAuth.user = null;
  mockAuth.login.mockResolvedValue(undefined);
  mockAuth.updateAddress.mockResolvedValue(undefined);
  jest.mocked(createUser).mockResolvedValue({ id: 1, nome: 'Ana', email: 'ana@example.com' });
  jest.mocked(redefinirSenha).mockResolvedValue(undefined);
  jest.mocked(solicitarRedefinicaoSenha).mockResolvedValue(undefined);
});

describe('Login', () => {
  const preencher = (email = 'ana@example.com', senha = 'segredo123') => {
    digitar('voce@email.com', email);
    digitar('Sua senha', senha);
  };

  it('entra e vai para a tela inicial', async () => {
    render(<LoginScreen />);
    preencher();
    await tocar('Entrar');
    expect(mockAuth.login).toHaveBeenCalledWith('ana@example.com', 'segredo123');
    expect(mockRouter.replace).toHaveBeenCalledWith('/home');
  });

  it.each([
    ['email-invalido', 'segredo123', 'Digite um e-mail válido.'],
    ['ana@example.com', 'curta', 'A senha precisa ter ao menos 8 caracteres.'],
  ])('bloqueia %s / %s', async (email, senha, erro) => {
    render(<LoginScreen />);
    preencher(email, senha);
    expect(screen.getByText(erro)).toBeTruthy();
    await tocar('Entrar');
    expect(mockAuth.login).not.toHaveBeenCalled();
  });

  it('mostra o erro e permanece na tela', async () => {
    mockAuth.login.mockRejectedValue(new Error('E-mail ou senha inválidos.'));
    render(<LoginScreen />);
    preencher();
    await tocar('Entrar');
    expect(screen.getByText('E-mail ou senha inválidos.')).toBeTruthy();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('redireciona quem já está autenticado', () => {
    mockAuth.user = { id: 1 };
    render(<LoginScreen />);
    expect(mockRouter.replace).toHaveBeenCalledWith('/home');
  });

  it('abre a recuperação de senha', async () => {
    render(<LoginScreen />);
    await tocar('Esqueci minha senha');
    expect(mockRouter.push).toHaveBeenCalledWith('/forgot-password');
  });
});

describe('Cadastro', () => {
  const preencher = (confirmacao = 'segredo123') => {
    digitar('Marina Lopes', ' Ana ');
    digitar('Seu sobrenome', 'Silva');
    digitar('CPF ou CNPJ', '12345678909');
    digitar('voce@email.com', 'ana@example.com');
    digitar('Mínimo de 8 caracteres', 'segredo123');
    digitar('Repita sua senha', confirmacao);
  };
  const aceitarTermos = () => fireEvent.press(screen.getByLabelText('Aceitar os Termos de Serviço'));

  it('abre a nova política de privacidade sem aceitar os termos automaticamente', async () => {
    const abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    try {
      render(<SignupScreen />);
      await act(async () => void fireEvent.press(screen.getByRole('link', { name: 'Abrir Política de Privacidade' })));
      expect(abrirUrl).toHaveBeenCalledWith('https://appuorkweb.vercel.app/');
      expect(screen.getByRole('checkbox', { name: 'Aceitar os Termos de Serviço', checked: false })).toBeTruthy();
    } finally {
      abrirUrl.mockRestore();
    }
  });

  it('cria a conta e já entra', async () => {
    render(<SignupScreen />);
    preencher();
    aceitarTermos();
    await tocar('Criar conta');
    expect(createUser).toHaveBeenCalledWith({
      nome: 'Ana', sobrenome: 'Silva', documento: '12345678909',
      email: 'ana@example.com', senha: 'segredo123', tipoPessoa: 'CPF',
    });
    expect(mockAuth.login).toHaveBeenCalledWith('ana@example.com', 'segredo123');
    expect(mockRouter.replace).toHaveBeenCalledWith('/home');
  });

  it('exige aceitar os termos', async () => {
    render(<SignupScreen />);
    preencher();
    await tocar('Criar conta');
    expect(createUser).not.toHaveBeenCalled();
  });

  it('exige senhas iguais', async () => {
    render(<SignupScreen />);
    preencher('outraSenha');
    aceitarTermos();
    await tocar('Criar conta');
    expect(screen.getByText('As senhas não coincidem.')).toBeTruthy();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('diferencia falha no cadastro de falha no login', async () => {
    jest.mocked(createUser).mockRejectedValueOnce(new Error('E-mail já cadastrado'));
    mockAuth.login.mockRejectedValue(new Error('timeout'));
    render(<SignupScreen />);
    preencher();
    aceitarTermos();
    await tocar('Criar conta');
    expect(screen.getByText('E-mail já cadastrado')).toBeTruthy();
    await tocar('Criar conta');
    expect(screen.getByText(/^Conta criada, mas não foi possível iniciar a sessão/)).toBeTruthy();
  });
});

describe('Esqueci a senha', () => {
  afterEach(() => jest.useRealTimers());

  it.each([['', 'Informe seu e-mail.'], ['ana@', 'Digite um e-mail válido.']])('valida "%s"', async (email, erro) => {
    render(<ForgotPasswordScreen />);
    digitar('voce@email.com', email);
    expect(screen.queryByText(erro)).toBeNull();
    await tocar('Enviar link');
    expect(screen.getByText(erro)).toBeTruthy();
    expect(solicitarRedefinicaoSenha).not.toHaveBeenCalled();
  });

  it('envia, espera 60 segundos e permite reenviar', async () => {
    jest.useFakeTimers();
    render(<ForgotPasswordScreen />);
    digitar('voce@email.com', ' ana@example.com ');
    await tocar('Enviar link');
    expect(solicitarRedefinicaoSenha).toHaveBeenCalledWith('ana@example.com');
    expect(screen.getByText('Verifique seu e-mail')).toBeTruthy();
    expect(screen.getByText('Reenviar e-mail em 60s')).toBeTruthy();

    for (let i = 0; i < 60; i += 1) act(() => void jest.advanceTimersByTime(1000));
    await tocar('Reenviar e-mail');
    expect(solicitarRedefinicaoSenha).toHaveBeenCalledTimes(2);
  });

  it('mostra o erro de envio', async () => {
    jest.mocked(solicitarRedefinicaoSenha).mockRejectedValue(new Error('Sem conexão'));
    render(<ForgotPasswordScreen />);
    digitar('voce@email.com', 'ana@example.com');
    await tocar('Enviar link');
    expect(screen.getByText('Sem conexão')).toBeTruthy();
    expect(screen.queryByText('Verifique seu e-mail')).toBeNull();
  });
});

describe('Redefinir senha', () => {
  const preencher = (senha: string, confirmacao = senha) => {
    digitar('Digite a nova senha', senha);
    digitar('Repita a nova senha', confirmacao);
  };

  it('recusa link sem token', async () => {
    render(<ResetPasswordScreen />);
    expect(screen.getByText('Este link é inválido ou já expirou.')).toBeTruthy();
    await tocar('Recuperar senha');
    expect(mockRouter.replace).toHaveBeenCalledWith('/forgot-password');
  });

  it.each([
    ['curta', 'curta', 'A senha precisa ter ao menos 8 caracteres.'],
    ['novaSenha1', 'novaSenha2', 'As senhas não coincidem.'],
  ])('valida %s / %s', async (senha, confirmacao, erro) => {
    mockParams = { token: 'tok' };
    render(<ResetPasswordScreen />);
    preencher(senha, confirmacao);
    await tocar('Redefinir senha');
    expect(screen.getByText(erro)).toBeTruthy();
    expect(redefinirSenha).not.toHaveBeenCalled();
  });

  it('redefine e volta ao login', async () => {
    mockParams = { token: ['tok', 'outro'] };
    render(<ResetPasswordScreen />);
    preencher('novaSenha1');
    await tocar('Redefinir senha');
    expect(redefinirSenha).toHaveBeenCalledWith('tok', 'novaSenha1');
    await tocar('Entrar');
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/login');
  });

  it('oferece novo e-mail quando o link expirou', async () => {
    mockParams = { token: 'tok' };
    jest.mocked(redefinirSenha).mockRejectedValue(new Error('Link expirado'));
    render(<ResetPasswordScreen />);
    preencher('novaSenha1');
    await tocar('Redefinir senha');
    expect(screen.getByText('Link expirado')).toBeTruthy();
    await tocar('Receber um novo e-mail');
    expect(mockRouter.replace).toHaveBeenCalledWith('/forgot-password');
  });
});

describe('Endereço', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => jest.useRealTimers());

  const consultar = async () => {
    digitar('00000000', '41950-320');
    await act(() => jest.advanceTimersByTimeAsync(400));
  };

  it('preenche pelo CEP e salva', async () => {
    jest.mocked(getAddressByCep).mockResolvedValue({
      cep: '41950-320', rua: 'Rua A', bairro: 'Rio Vermelho', cidade: 'Salvador', estado: 'ba',
    });
    render(<AddressScreen />);
    await consultar();
    expect(screen.getByDisplayValue('Rua A')).toBeTruthy();
    digitar('Número do imóvel', ' 10 ');
    await tocar('Salvar endereço');
    expect(mockAuth.updateAddress).toHaveBeenCalledWith({
      cep: '41950320', rua: 'Rua A', numero: '10', bairro: 'Rio Vermelho', cidade: 'Salvador', estado: 'BA',
    });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('não consulta CEP incompleto e mostra erro da consulta', async () => {
    jest.mocked(getAddressByCep).mockRejectedValue(new Error('CEP não encontrado'));
    render(<AddressScreen />);
    digitar('00000000', '4195');
    await act(() => jest.advanceTimersByTimeAsync(400));
    expect(getAddressByCep).not.toHaveBeenCalled();
    await consultar();
    expect(screen.getByText('CEP não encontrado')).toBeTruthy();
  });
});
