/** Validações locais e transformação de dados de demandas, propostas e prestadores. */
import * as demanda from '../../services/demandaService';
import { buscarCategorias } from '../../services/categoriaService';
import { obterLocalizacaoAtual, sincronizarLocalizacaoParaBusca, sincronizarLocalizacaoUsuario } from '../../services/locationService';
import * as prestador from '../../services/prestadorService';
import * as proposta from '../../services/propostaService';
import { getToken } from '../../services/token-storage';
import { API, chamada, FormDataFalso, responder, tokenValido, usarFormDataFalso } from '../helpers/http';

jest.mock('../../services/token-storage', () => ({ getToken: jest.fn() }));
jest.mock('../../services/locationService', () => ({
  obterLocalizacaoAtual: jest.fn(),
  sincronizarLocalizacaoParaBusca: jest.fn(),
  sincronizarLocalizacaoUsuario: jest.fn(),
}));

usarFormDataFalso();
const campos = () => (chamada().corpoBruto as FormDataFalso).campos;

beforeEach(() => {
  jest.mocked(getToken).mockResolvedValue(tokenValido());
  jest.mocked(sincronizarLocalizacaoParaBusca).mockResolvedValue(true);
  jest.mocked(sincronizarLocalizacaoUsuario).mockResolvedValue(true);
  jest.mocked(obterLocalizacaoAtual).mockResolvedValue({ latitude: -12.9, longitude: -38.5 });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('publicarDemanda', () => {
  const payload = {
    categoriaId: 2, titulo: 'Trocar lâmpada', descricao: 'Lâmpada da sala',
    localizacao: 'Salvador', urgencia: 'URGENTE' as const,
  };

  it('envia os dados com a localização do aparelho e devolve a demanda', async () => {
    responder({ success: true, data: { id: 1 } });
    await expect(demanda.publicarDemanda(payload)).resolves.toEqual({ id: 1 });
    expect(campos()).toEqual({
      categoriaId: ['2'], titulo: ['Trocar lâmpada'], descricao: ['Lâmpada da sala'],
      localizacao: ['Salvador'], urgencia: ['URGENTE'], latitude: ['-12.9'], longitude: ['-38.5'],
    });
  });

  it('usa coordenadas, orçamento e fotos informados', async () => {
    responder({ success: true, data: { id: 1 } });
    await demanda.publicarDemanda({
      ...payload, latitude: 0, longitude: 0, orcamento: 150.5,
      fotos: [{ uri: 'file:///a.png', nome: 'a.png', contentType: 'image/png' }],
    });
    expect(obterLocalizacaoAtual).not.toHaveBeenCalled();
    expect(campos()).toMatchObject({
      latitude: ['0'], longitude: ['0'], orcamento: ['150.5'],
      fotos: [{ uri: 'file:///a.png', name: 'a.png', type: 'image/png' }],
    });
  });

  it('exige autorização de localização', async () => {
    jest.mocked(sincronizarLocalizacaoUsuario).mockResolvedValue(false);
    await expect(demanda.publicarDemanda(payload)).rejects.toThrow('Autorize a localização');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('não publica sem coordenadas', async () => {
    jest.mocked(obterLocalizacaoAtual).mockResolvedValue(null);
    await expect(demanda.publicarDemanda(payload)).rejects.toThrow('obter a localização necessária');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('bloqueia conteúdo ofensivo antes da requisição', async () => {
    await expect(demanda.publicarDemanda({ ...payload, titulo: 'babaca' })).rejects.toThrow('O campo título');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejeita success false', async () => {
    responder({ success: false, message: 'Categoria inativa', data: null });
    await expect(demanda.publicarDemanda(payload)).rejects.toThrow('Categoria inativa');
  });
});

describe('consulta de demandas', () => {
  const pagina = { content: [], number: 0, totalPages: 0, totalElements: 0, last: true };

  it('inclui filtros, ordenação e localização na busca', async () => {
    responder({ success: true, data: pagina });
    const { signal } = new AbortController();
    await expect(demanda.buscarDemandasDisponiveis(1, 10, signal, 3, 'MAIOR_ORCAMENTO')).resolves.toEqual(pagina);
    expect(chamada().url).toBe(
      `${API}/demandas/disponiveis?page=1&size=10&categoriaId=3&ordenacao=MAIOR_ORCAMENTO&usarLocalizacao=true`
    );
    expect(chamada().signal).toBe(signal);
  });

  it('segue sem proximidade se a localização falhar', async () => {
    jest.mocked(sincronizarLocalizacaoParaBusca).mockRejectedValue(new Error('GPS'));
    responder({ success: true, data: pagina });
    await demanda.buscarDemandasDisponiveis();
    expect(chamada().url).toContain('usarLocalizacao=false');
  });

  it.each([[-1, 20], [0.5, 20], [0, 0], [0, 51]])('rejeita página %p com tamanho %p', async (p, t) => {
    await expect(demanda.buscarDemandasDisponiveis(p, t)).rejects.toThrow('Paginação inválida.');
  });

  it('rejeita categoria e formato inválidos', async () => {
    await expect(demanda.buscarDemandasDisponiveis(0, 20, undefined, 0)).rejects.toThrow('categoria válida');
    responder({ success: true, data: [] });
    await expect(demanda.buscarDemandasDisponiveis()).rejects.toThrow('Resposta inválida');
  });

  it('devolve as demandas do cliente e rejeita formato incompatível', async () => {
    responder({ success: true, data: [{ id: 1 }] });
    await expect(demanda.buscarMinhasDemandas()).resolves.toEqual([{ id: 1 }]);
    responder({ success: true, data: {} });
    await expect(demanda.buscarMinhasDemandas()).rejects.toThrow('carregar suas demandas');
  });
});

describe('candidaturas', () => {
  it('remove espaços e envia mensagem vazia como null', async () => {
    responder({ success: true, data: { id: 1 } });
    responder({ success: true, data: { id: 2 } });
    await demanda.enviarCandidatura(9, 50, ' Posso ir ');
    await demanda.enviarCandidatura(9, 50, '  ');
    expect(chamada(0).json).toEqual({ valor: 50, mensagem: 'Posso ir' });
    expect(chamada(1).json).toEqual({ valor: 50, mensagem: null });
  });

  it.each([
    ['demanda', () => demanda.enviarCandidatura(0, 50, ''), 'Demanda inválida.'],
    ['valor zero', () => demanda.enviarCandidatura(9, 0, ''), 'valor válido'],
    ['valor NaN', () => demanda.enviarCandidatura(9, NaN, ''), 'valor válido'],
    ['mensagem longa', () => demanda.enviarCandidatura(9, 1, 'x'.repeat(501)), '500 caracteres'],
    ['mensagem ofensiva', () => demanda.enviarCandidatura(9, 1, 'babaca'), 'O campo mensagem'],
    ['id na listagem', () => demanda.buscarCandidaturasDaDemanda(-1), 'Demanda inválida.'],
    ['id na busca', () => demanda.buscarDemandaDisponivel(1.5), 'Demanda inválida.'],
    ['candidatura', () => demanda.selecionarCandidatura(9, 0), 'Candidatura inválida.'],
  ])('valida %s sem chamar a API', async (_caso, executar, mensagem) => {
    await expect(executar()).rejects.toThrow(mensagem);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejeita lista de candidaturas ausente', async () => {
    responder({ success: true, data: { demandaId: 9 } });
    await expect(demanda.buscarCandidaturasDaDemanda(9)).rejects.toThrow('Resposta inválida');
  });
});

describe('propostas', () => {
  const nova = {
    prestadorId: 7, tipoServico: 'Pintura', descricao: 'Pintar sala',
    localizacao: 'Salvador', urgencia: 'HOJE' as const,
  };

  it('envia proposta com foto', async () => {
    responder({ success: true });
    await proposta.enviarProposta({ ...nova, foto: { uri: 'file:///a', nome: 'a.jpg', contentType: 'image/jpeg' } });
    expect(campos()).toEqual({
      prestadorId: ['7'], tipoServico: ['Pintura'], descricao: ['Pintar sala'],
      localizacao: ['Salvador'], urgencia: ['HOJE'],
      foto: [{ uri: 'file:///a', name: 'a.jpg', type: 'image/jpeg' }],
    });
  });

  it('bloqueia textos ofensivos em propostas e avaliações', async () => {
    await expect(proposta.enviarProposta({ ...nova, descricao: 'babaca' })).rejects.toThrow('O campo descrição');
    await expect(
      proposta.avaliarPrestador(1, { nota: 1, destaque: null, comentario: 'babaca' })
    ).rejects.toThrow('O campo comentário');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('valida os indicadores do prestador', async () => {
    const resumo = { novasDemandas: 1, emAndamento: 2, concluido: 3, faturamentoUltimos30Dias: 99.5 };
    responder({ success: true, data: resumo });
    await expect(proposta.buscarResumoPrestador()).resolves.toEqual(resumo);
    responder({ success: true, data: { ...resumo, emAndamento: '2' } });
    await expect(proposta.buscarResumoPrestador()).rejects.toThrow('indicadores recebidos são inválidos');
  });

  it.each([
    ['demandas do prestador', proposta.buscarDemandasDoPrestador],
    ['histórico do cliente', proposta.buscarHistoricoDoCliente],
  ])('devolve lista vazia sem %s', async (_caso, buscar) => {
    responder({ success: true, data: null });
    await expect(buscar()).resolves.toEqual([]);
  });

  it('envia o valor cobrado, a nota e a avaliação', async () => {
    const avaliacao = { nota: 5, destaque: null, comentario: 'Ótimo' };
    responder({ success: true, data: { id: 4 } });
    responder({ success: true });
    responder({ success: true, data: { propostaId: 4 } });

    await expect(proposta.solicitarConclusao(4, 200)).resolves.toEqual({ id: 4 });
    await proposta.avaliarCliente(4, 3);
    await expect(proposta.avaliarPrestador(4, avaliacao)).resolves.toEqual({ propostaId: 4 });

    expect([0, 1, 2].map((i) => chamada(i).json)).toEqual([{ valorCobrado: 200 }, { nota: 3 }, avaliacao]);
  });

  it.each([
    ['aceitar', proposta.aceitarProposta],
    ['recusar', proposta.recusarProposta],
    ['confirmar', proposta.confirmarConclusao],
    ['detalhar', proposta.buscarDetalheDemanda],
    ['obter contato', proposta.buscarContatoWhatsApp],
  ])('devolve os dados ao %s', async (_caso, executar) => {
    responder({ success: true, data: { id: 4 } });
    await expect(executar(4)).resolves.toEqual({ id: 4 });
  });
});

describe('busca de prestadores', () => {
  it('normaliza a página recebida', async () => {
    responder({ data: { content: [{ id: 1 }], page: 1, size: 10, totalElements: 11, totalPages: 2, first: false, last: true } });
    await expect(prestador.buscarPaginaPrestadoresProximos(1, 10, 4)).resolves.toEqual({
      content: [{ id: 1 }], page: 1, size: 10, totalElements: 11, totalPages: 2, first: false, last: true,
    });
    expect(chamada().url).toBe(`${API}/prestadores?page=1&size=10&usarLocalizacao=true&avaliacaoMinima=4`);
  });

  it('trata resposta sem dados como página vazia', async () => {
    responder({});
    await expect(prestador.buscarPrestadoresPorTermo('x')).resolves.toEqual({
      content: [], page: 0, size: 0, totalElements: 0, totalPages: 0, first: true, last: true,
    });
  });

  it('filtra por categoria e avaliação', async () => {
    responder({ data: { content: [{ id: 1 }] } });
    await expect(prestador.buscarPrestadoresCategoria(3, 4.5)).resolves.toEqual([{ id: 1 }]);
    expect(chamada().url).toBe(
      `${API}/prestadores?categoriaId=3&page=0&size=30&usarLocalizacao=true&avaliacaoMinima=4.5`
    );
  });

  it('codifica o termo e omite busca em branco', async () => {
    responder({});
    responder({});
    await prestador.buscarPrestadoresPorTermo(' João & Cia ');
    await prestador.buscarPrestadoresPorTermo('  ');
    expect(new URL(chamada(0).url).searchParams.get('busca')).toBe('João & Cia');
    expect(new URL(chamada(1).url).searchParams.has('busca')).toBe(false);
  });
});

describe('perfil do prestador', () => {
  const servico = { titulo: ' Pintura ', descricao: ' Parede ', valor: 0 };

  it.each([[true, true], [false, false], [null, false]])('cadastro com data=%p => %p', async (data, esperado) => {
    responder({ data });
    await expect(prestador.verificarCadastroPrestador()).resolves.toBe(esperado);
  });

  it('exige localização para atualizar a posição', async () => {
    jest.mocked(obterLocalizacaoAtual).mockResolvedValue(null);
    await expect(prestador.atualizarLocalizacaoPrestador()).rejects.toThrow('Permita o acesso à localização');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('envia a posição atual', async () => {
    responder({ data: { latitude: -12.9 } });
    await expect(prestador.atualizarLocalizacaoPrestador()).resolves.toEqual({ latitude: -12.9 });
    expect(chamada().json).toEqual({ latitude: -12.9, longitude: -38.5 });
  });

  it('remove espaços ao salvar serviço e aceita valor zero', async () => {
    responder({ success: true, data: { id: 1 } });
    responder({ success: true, data: { id: 1 } });
    await expect(prestador.adicionarServicoPrestador(servico)).resolves.toEqual({ id: 1 });
    await expect(prestador.atualizarServicoPrestador(1, servico)).resolves.toEqual({ id: 1 });
    const esperado = { titulo: 'Pintura', descricao: 'Parede', valor: 0 };
    expect(chamada(0).json).toEqual(esperado);
    expect(chamada(1).json).toEqual(esperado);
  });

  it('salva descrição e categorias', async () => {
    responder({ success: true, data: { id: 7 } });
    responder({ success: true, data: ['Pintura'] });
    await expect(
      prestador.atualizarPerfilPrestador({ descricao: ' Pintor ', categoriasIds: [1] })
    ).resolves.toEqual({ id: 7 });
    await expect(prestador.atualizarCategoriasPrestador([1])).resolves.toEqual(['Pintura']);
    expect(chamada(0).json).toEqual({ descricao: 'Pintor', categoriasIds: [1] });
  });

  it.each([
    ['título vazio', () => prestador.adicionarServicoPrestador({ ...servico, titulo: ' ' }), 'Informe o título'],
    ['descrição vazia', () => prestador.adicionarServicoPrestador({ ...servico, descricao: '' }), 'Informe uma descrição'],
    ['título longo', () => prestador.adicionarServicoPrestador({ ...servico, titulo: 'x'.repeat(81) }), '80 caracteres'],
    ['descrição longa', () => prestador.adicionarServicoPrestador({ ...servico, descricao: 'x'.repeat(301) }), '300 caracteres'],
    ['valor negativo', () => prestador.adicionarServicoPrestador({ ...servico, valor: -1 }), 'valor válido'],
    ['valor acima do limite', () => prestador.adicionarServicoPrestador({ ...servico, valor: 1e8 }), 'valor válido'],
    ['serviço ofensivo', () => prestador.adicionarServicoPrestador({ ...servico, titulo: 'babaca' }), 'O campo título'],
    ['id ao editar', () => prestador.atualizarServicoPrestador(0, servico), 'Serviço inválido.'],
    ['id ao excluir', () => prestador.excluirServicoPrestador(-1), 'Serviço inválido.'],
    ['categorias vazias', () => prestador.atualizarCategoriasPrestador([]), 'categoria válida'],
    ['perfil sem descrição', () => prestador.atualizarPerfilPrestador({ descricao: ' ', categoriasIds: [1] }), 'descrição profissional'],
    ['perfil longo', () => prestador.atualizarPerfilPrestador({ descricao: 'x'.repeat(501), categoriasIds: [1] }), '500 caracteres'],
    ['perfil sem categoria', () => prestador.atualizarPerfilPrestador({ descricao: 'Oi', categoriasIds: [0] }), 'categoria válida'],
  ])('valida %s sem chamar a API', async (_caso, executar, mensagem) => {
    await expect(executar()).rejects.toThrow(mensagem);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('buscarCategorias', () => {
  it('devolve a lista e trata formato inesperado como vazio', async () => {
    responder([{ id: 1, nome: 'Elétrica' }]);
    await expect(buscarCategorias()).resolves.toEqual([{ id: 1, nome: 'Elétrica' }]);
    responder({});
    await expect(buscarCategorias()).resolves.toEqual([]);
  });
});
