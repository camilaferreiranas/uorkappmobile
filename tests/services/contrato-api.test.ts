/** Regras comuns a todos os serviços autenticados: rota, token, sessão e mensagens de erro. */
import * as api from '../../services/api';
import * as categoria from '../../services/categoriaService';
import * as demanda from '../../services/demandaService';
import * as notificacao from '../../services/notificacaoService';
import * as prestador from '../../services/prestadorService';
import * as proposta from '../../services/propostaService';
import { getToken } from '../../services/token-storage';
import { API, chamada, responder, responderSemJson, tokenValido } from '../helpers/http';

jest.mock('../../services/token-storage', () => ({ getToken: jest.fn() }));
jest.mock('../../services/locationService', () => ({
  obterLocalizacaoAtual: jest.fn(async () => ({ latitude: -12.9, longitude: -38.5 })),
  sincronizarLocalizacaoParaBusca: jest.fn(async () => false),
  sincronizarLocalizacaoUsuario: jest.fn(async () => true),
}));

const servico = { titulo: 'Pintura', descricao: 'Pintura de parede', valor: 100 };
const cadastro = {
  descricao: 'Eletricista',
  categoriasIds: [1],
  endereco: { cep: '', rua: '', numero: '', bairro: '', cidade: '', estado: '' },
};
const novaProposta = {
  prestadorId: 1,
  tipoServico: 'Pintura',
  descricao: 'Pintar a sala',
  localizacao: 'Salvador',
  urgencia: 'NORMAL' as const,
};
const novaDemanda = { ...novaProposta, categoriaId: 1, titulo: 'Pintura' };

type Caso = [nome: string, executar: () => Promise<unknown>, metodo: string, rota: string];

const casos: Caso[] = [
  ['getAddressByCep', () => api.getAddressByCep('41950-320'), 'GET', '/enderecos/cep/41950320'],
  ['getProviderProfile', () => api.getProviderProfile(7), 'GET', '/prestadores/7/perfil'],
  ['getPortfolio', () => api.getPortfolio(7), 'GET', '/prestadores/7/portfolio'],
  ['deletePortfolioPhoto', () => api.deletePortfolioPhoto(7, 3), 'DELETE', '/prestadores/7/portfolio/3'],
  ['buscarCategorias', () => categoria.buscarCategorias(), 'GET', '/categorias'],
  ['buscarNotificacoes', () => notificacao.buscarNotificacoes(), 'GET', '/notificacoes'],
  ['buscarNotificacoesCliente', () => notificacao.buscarNotificacoesCliente(), 'GET', '/notificacoes/cliente'],
  ['marcarNotificacaoComoLida', () => notificacao.marcarNotificacaoComoLida(5), 'PATCH', '/notificacoes/5/lida'],
  ['publicarDemanda', () => demanda.publicarDemanda(novaDemanda), 'POST', '/demandas'],
  ['buscarMinhasDemandas', () => demanda.buscarMinhasDemandas(), 'GET', '/demandas/minhas'],
  ['buscarDemandaDisponivel', () => demanda.buscarDemandaDisponivel(9), 'GET', '/demandas/disponiveis/9?usarLocalizacao=false'],
  ['enviarCandidatura', () => demanda.enviarCandidatura(9, 50, 'Oi'), 'POST', '/demandas/9/candidaturas'],
  ['buscarCandidaturasDaDemanda', () => demanda.buscarCandidaturasDaDemanda(9), 'GET', '/demandas/9/candidaturas'],
  ['selecionarCandidatura', () => demanda.selecionarCandidatura(9, 2), 'PATCH', '/demandas/9/candidaturas/2/selecionar'],
  ['enviarProposta', () => proposta.enviarProposta(novaProposta), 'POST', '/propostas'],
  ['buscarResumoPrestador', () => proposta.buscarResumoPrestador(), 'GET', '/propostas/prestador/resumo'],
  ['buscarDemandasDoPrestador', () => proposta.buscarDemandasDoPrestador(), 'GET', '/propostas/prestador/demandas'],
  ['buscarHistoricoDoCliente', () => proposta.buscarHistoricoDoCliente(), 'GET', '/propostas/cliente/historico'],
  ['buscarContatoWhatsApp', () => proposta.buscarContatoWhatsApp(4), 'GET', '/propostas/4/contato-whatsapp'],
  ['aceitarProposta', () => proposta.aceitarProposta(4), 'PATCH', '/propostas/4/aceitar'],
  ['recusarProposta', () => proposta.recusarProposta(4), 'PATCH', '/propostas/4/recusar'],
  ['solicitarConclusao', () => proposta.solicitarConclusao(4, 200), 'PATCH', '/propostas/4/solicitar-conclusao'],
  ['confirmarConclusao', () => proposta.confirmarConclusao(4), 'PATCH', '/propostas/4/confirmar-conclusao'],
  ['naoConfirmarConclusao', () => proposta.naoConfirmarConclusao(4), 'PATCH', '/propostas/4/nao-confirmar-conclusao'],
  ['avaliarCliente', () => proposta.avaliarCliente(4, 5), 'PATCH', '/propostas/4/avaliar-cliente'],
  ['avaliarPrestador', () => proposta.avaliarPrestador(4, { nota: 5, destaque: null, comentario: null }), 'PATCH', '/propostas/4/avaliar-prestador'],
  ['buscarDetalheDemanda', () => proposta.buscarDetalheDemanda(4), 'GET', '/propostas/4/detalhe-demanda'],
  ['verificarCadastroPrestador', () => prestador.verificarCadastroPrestador(), 'GET', '/prestadores/me/status'],
  ['cadastrarPrestador', () => prestador.cadastrarPrestador(cadastro), 'POST', '/prestadores'],
  ['buscarPrestadoresProximos', () => prestador.buscarPrestadoresProximos(), 'GET', '/prestadores?page=0&size=4&usarLocalizacao=false'],
  ['atualizarLocalizacaoPrestador', () => prestador.atualizarLocalizacaoPrestador(), 'PUT', '/prestadores/localizacao'],
  ['buscarPerfilPrestador', () => prestador.buscarPerfilPrestador(7), 'GET', '/prestadores/7/perfil'],
  ['buscarMeuPerfilPrestador', () => prestador.buscarMeuPerfilPrestador(), 'GET', '/prestadores/me/perfil'],
  ['atualizarCategoriasPrestador', () => prestador.atualizarCategoriasPrestador([1]), 'PUT', '/prestadores/me/categorias'],
  ['atualizarPerfilPrestador', () => prestador.atualizarPerfilPrestador({ descricao: 'Oi', categoriasIds: [1] }), 'PUT', '/prestadores/me/perfil'],
  ['adicionarServicoPrestador', () => prestador.adicionarServicoPrestador(servico), 'POST', '/prestadores/me/servicos'],
  ['atualizarServicoPrestador', () => prestador.atualizarServicoPrestador(3, servico), 'PUT', '/prestadores/me/servicos/3'],
  ['excluirServicoPrestador', () => prestador.excluirServicoPrestador(3), 'DELETE', '/prestadores/me/servicos/3'],
];

describe.each(casos)('%s', (nome, executar, metodo, rota) => {
  beforeEach(() => {
    jest.mocked(getToken).mockResolvedValue(tokenValido());
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('chama a rota correta com o token e prioriza a mensagem de validação da API', async () => {
    responder({ erros: ['Erro específico'], message: 'Erro genérico' }, 422);

    await expect(executar()).rejects.toThrow('Erro específico');
    expect(chamada()).toMatchObject({ url: `${API}${rota}`, metodo });
    expect(chamada().headers.Authorization).toBe('Bearer token-de-teste');
  });

  it('usa a mensagem geral quando não há erros de validação', async () => {
    responder({ message: 'Erro genérico' }, 500);
    await expect(executar()).rejects.toThrow('Erro genérico');
  });

  // getAddressByCep ainda não trata corpo que não é JSON; veja api.test.ts.
  if (nome !== 'getAddressByCep') {
    it('mostra mensagem compreensível quando o corpo não é JSON', async () => {
      responderSemJson(502);
      await expect(executar()).rejects.toThrow(/^(Não foi possível|Erro)/);
    });
  }

  it.each([
    ['ausente', null],
    ['expirada', { accessToken: 'velho', expiresAt: 1 }],
  ])('não faz requisição com sessão %s', async (_caso, token) => {
    jest.mocked(getToken).mockResolvedValue(token);
    await expect(executar()).rejects.toThrow('Sessão expirada. Entre novamente.');
    expect(fetch).not.toHaveBeenCalled();
  });
});
