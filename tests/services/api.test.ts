import {
  ApiRequestError,
  getAddressByCep,
  getPortfolio,
  getUserProfile,
  login,
  loginWithGoogle,
  removeUserProfilePhoto,
  updateUserAddress,
  updateUserProfile,
  uploadPortfolioPhoto,
  uploadUserProfilePhoto,
} from '../../services/api';
import { redefinirSenha, solicitarRedefinicaoSenha } from '../../services/senhaService';
import { getToken } from '../../services/token-storage';
import { createUser } from '../../services/userService';
import { API, chamada, FormDataFalso, responder, responderSemJson, tokenValido, usarFormDataFalso } from '../helpers/http';

jest.mock('../../services/token-storage', () => ({ getToken: jest.fn() }));

usarFormDataFalso();
beforeEach(() => jest.mocked(getToken).mockResolvedValue(tokenValido()));

describe('login', () => {
  const credenciais = { email: 'ana@example.com', senha: 'segredo123' };

  it.each([
    ['na raiz', { accessToken: 'abc', expiresIn: '3600' }],
    ['dentro de data', { data: { accessToken: 'abc', expiresIn: 3600 } }],
  ])('lê o token %s da resposta', async (_caso, corpo) => {
    responder(corpo);
    await expect(login(credenciais)).resolves.toEqual({ accessToken: 'abc', expiresIn: 3600 });
    expect(chamada()).toMatchObject({ url: `${API}/login`, metodo: 'POST', json: credenciais });
  });

  it('rejeita resposta sem token', async () => {
    responder({ success: true });
    await expect(login(credenciais)).rejects.toThrow('Resposta de login inválida.');
  });

  it('usa a mensagem padrão quando a API não explica o erro', async () => {
    responderSemJson(401);
    await expect(login(credenciais)).rejects.toThrow('E-mail ou senha inválidos.');
  });
});

describe('loginWithGoogle', () => {
  const payload = { googleId: '1', email: 'ana@example.com', nome: 'Ana', sobrenome: 'Silva' };

  it('envia os dados do Google', async () => {
    responder({ accessToken: 'abc', expiresIn: 10 });
    await expect(loginWithGoogle(payload)).resolves.toEqual({ accessToken: 'abc', expiresIn: 10 });
    expect(chamada()).toMatchObject({ url: `${API}/auth/google`, json: payload });
  });

  it('informa a falha', async () => {
    responderSemJson(500);
    await expect(loginWithGoogle(payload)).rejects.toThrow('Erro ao autenticar com Google.');
  });
});

describe('perfil do usuário', () => {
  const perfil = { id: 1, nome: 'Ana' };

  it('carrega o perfil', async () => {
    responder({ data: perfil });
    await expect(getUserProfile('t1')).resolves.toEqual(perfil);
    expect(chamada().headers.Authorization).toBe('Bearer t1');
  });

  it('preserva o status para distinguir sessão recusada de falha temporária', async () => {
    responder({ message: 'Não autorizado' }, 401);
    const erro = await getUserProfile('t1').catch((e) => e);
    expect(erro).toBeInstanceOf(ApiRequestError);
    expect(erro).toMatchObject({ status: 401, message: 'Não autorizado' });
  });

  it('atualiza dados e endereço', async () => {
    const endereco = { rua: 'A', numero: '1', bairro: 'B', cidade: 'C', estado: 'BA', cep: '41950320' };
    responder({ data: perfil });
    responder({ data: perfil });

    await expect(updateUserProfile('t1', { telefone: '71982341675' })).resolves.toEqual(perfil);
    await expect(updateUserAddress('t1', endereco)).resolves.toEqual(perfil);

    expect(chamada(0)).toMatchObject({ metodo: 'PUT', json: { telefone: '71982341675' } });
    expect(chamada(1)).toMatchObject({ metodo: 'PUT', json: { endereco } });
  });

  it('informa falhas de atualização e remoção', async () => {
    responder({}, 500);
    await expect(updateUserProfile('t1', { telefone: '' })).rejects.toThrow('atualizar o perfil');
    responder({}, 500);
    await expect(removeUserProfilePhoto('t1')).rejects.toThrow('remover a foto');
  });

  it('remove a foto', async () => {
    responder({ data: perfil });
    await expect(removeUserProfilePhoto('t1')).resolves.toEqual(perfil);
    expect(chamada()).toMatchObject({ url: `${API}/usuario/perfil/foto`, metodo: 'DELETE' });
  });
});

describe('uploadUserProfilePhoto', () => {
  const foto = { uri: 'file:///foto.jpg', contentType: 'image/jpeg' as const, size: 123 };
  const conteudo = { size: 123 };
  const autorizacao = { data: { uploadUrl: 'https://storage.test/upload', objectKey: 'fotos/1' } };
  const lerArquivoLocal = () =>
    jest.mocked(fetch).mockResolvedValueOnce({ blob: async () => conteudo } as never);

  it('autoriza, envia ao armazenamento sem o token do app e confirma', async () => {
    responder(autorizacao);
    lerArquivoLocal();
    responder(null);
    responder({ data: { id: 1 } });

    await expect(uploadUserProfilePhoto('t1', foto)).resolves.toEqual({ id: 1 });

    expect(chamada(0).json).toEqual({ contentType: 'image/jpeg', tamanhoBytes: 123 });
    expect(chamada(2)).toMatchObject({
      url: 'https://storage.test/upload',
      metodo: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      corpoBruto: conteudo,
    });
    expect(chamada(2).headers.Authorization).toBeUndefined();
    expect(chamada(3)).toMatchObject({ metodo: 'PATCH', json: { objectKey: 'fotos/1' } });
  });

  it('não envia nada se a autorização falhar', async () => {
    responder({ erros: ['Foto muito grande'] }, 400);
    await expect(uploadUserProfilePhoto('t1', foto)).rejects.toThrow('Foto muito grande');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('não confirma se o armazenamento recusar', async () => {
    responder(autorizacao);
    lerArquivoLocal();
    responder(null, 403);
    await expect(uploadUserProfilePhoto('t1', foto)).rejects.toThrow('para o armazenamento');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('informa quando só a confirmação falha', async () => {
    responder(autorizacao);
    lerArquivoLocal();
    responder(null);
    responder({}, 500);
    await expect(uploadUserProfilePhoto('t1', foto)).rejects.toThrow('A foto foi enviada, mas');
  });
});

describe('getAddressByCep', () => {
  it('devolve o endereço', async () => {
    responder({ data: { cep: '41950320', rua: 'Rua A' } });
    await expect(getAddressByCep('41950-320')).resolves.toMatchObject({ rua: 'Rua A' });
  });
});

// Defeito conhecido: estas funções leem o corpo sem tratar respostas que não são JSON, e a tela
// exibe o erro técnico. Quando for corrigido, este teste falhará: troque it.failing por it.
describe('erro sem JSON (ex.: 502 do proxy)', () => {
  it.failing.each([
    ['getAddressByCep', () => getAddressByCep('41950320'), 'Não foi possível consultar o CEP.'],
    ['updateUserProfile', () => updateUserProfile('t1', { telefone: '' }), 'Não foi possível atualizar o perfil.'],
    ['updateUserAddress', () => updateUserAddress('t1', {} as never), 'Não foi possível salvar o endereço.'],
    ['removeUserProfilePhoto', () => removeUserProfilePhoto('t1'), 'Não foi possível remover a foto de perfil.'],
    ['createUser', () => createUser({} as never), 'Erro ao criar conta. Tente novamente.'],
  ])('%s mostra a mensagem padrão', async (_nome, executar, mensagem) => {
    responderSemJson(502);
    await expect(executar()).rejects.toThrow(mensagem);
  });
});

describe('portfólio', () => {
  it('devolve lista vazia quando não há dados', async () => {
    responder({ data: null });
    await expect(getPortfolio(7)).resolves.toEqual([]);
  });

  it('envia a foto como formulário e completa nome e tipo ausentes', async () => {
    responder({ data: { id: 3 } });
    await expect(uploadPortfolioPhoto(7, { uri: 'file:///a', width: 1, height: 1 })).resolves.toEqual({ id: 3 });
    expect((chamada().corpoBruto as FormDataFalso).campos.file).toEqual([
      { uri: 'file:///a', name: expect.stringMatching(/^portfolio-\d+\.jpg$/), type: 'image/jpeg' },
    ]);
    // O Content-Type precisa ficar a cargo do fetch, que define o boundary.
    expect(chamada().headers['Content-Type']).toBeUndefined();
  });
});

describe('createUser', () => {
  const payload = {
    nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', senha: 'segredo123',
    documento: '123', tipoPessoa: 'CPF' as const,
  };

  it('cria a conta', async () => {
    responder({ data: { id: 1 } }, 201);
    await expect(createUser(payload)).resolves.toEqual({ id: 1 });
    expect(chamada()).toMatchObject({ url: `${API}/usuario`, metodo: 'POST', json: payload });
  });

  it.each([
    [{ erros: ['E-mail já cadastrado'] }, 'E-mail já cadastrado'],
    [{}, 'Erro ao criar conta. Tente novamente.'],
  ])('informa a falha %j', async (corpo, mensagem) => {
    responder(corpo, 400);
    await expect(createUser(payload)).rejects.toThrow(mensagem);
  });
});

describe('recuperação de senha', () => {
  it('solicita o e-mail e redefine com o token do link', async () => {
    responder(null, 204);
    responder(null, 204);
    await solicitarRedefinicaoSenha('ana@example.com');
    await redefinirSenha('tok', 'novaSenha1');

    expect(chamada(0)).toMatchObject({ url: `${API}/senha/esqueci`, metodo: 'POST', json: { email: 'ana@example.com' } });
    expect(chamada(1)).toMatchObject({ url: `${API}/senha/redefinir`, json: { token: 'tok', novaSenha: 'novaSenha1' } });
  });

  it('mostra a mensagem da API apenas no status 400', async () => {
    responder({ erros: ['Link expirado'] }, 400);
    await expect(redefinirSenha('tok', 'x')).rejects.toThrow('Link expirado');

    responder({ erros: ['NullPointerException'] }, 500);
    await expect(redefinirSenha('tok', 'x')).rejects.toThrow('Não foi possível redefinir a senha.');
  });

  it('informa falta de conexão', async () => {
    jest.mocked(fetch).mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(solicitarRedefinicaoSenha('a@b.co')).rejects.toThrow('Sem conexão com o servidor.');
  });
});
