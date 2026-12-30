/** Telas de contratação: publicar demanda, enviar proposta, candidatos, avaliação e serviços. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Linking, TouchableOpacity } from 'react-native';
import PublicarScreen from '../../app/(tabs)/publicar';
import AddProfessionalServiceScreen from '../../app/add-professional-service';
import DemandCandidatesScreen from '../../app/demand-candidates';
import ReviewScreen from '../../app/review';
import SendProposalScreen from '../../app/send-proposal';
import { getAddressByCep } from '../../services/api';
import { buscarCategorias } from '../../services/categoriaService';
import { buscarCandidaturasDaDemanda, publicarDemanda, selecionarCandidatura } from '../../services/demandaService';
import { obterLocalizacaoDetalhadaAtual } from '../../services/locationService';
import { adicionarServicoPrestador, atualizarServicoPrestador } from '../../services/prestadorService';
import { avaliarPrestador, buscarContatoWhatsApp, enviarProposta } from '../../services/propostaService';

const mockRouter = { replace: jest.fn(), push: jest.fn(), back: jest.fn() };
const mockAuth = { user: null as object | null, updatePhone: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (efeito: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(efeito, [efeito]);
  },
}));
jest.mock('../../contexts/auth-context', () => ({ useAuth: () => mockAuth }));
jest.mock('../../services/api', () => ({ getAddressByCep: jest.fn() }));
jest.mock('../../services/categoriaService', () => ({ buscarCategorias: jest.fn() }));
jest.mock('../../services/locationService', () => ({ obterLocalizacaoDetalhadaAtual: jest.fn() }));
jest.mock('../../services/demandaService', () => ({
  buscarCandidaturasDaDemanda: jest.fn(),
  publicarDemanda: jest.fn(),
  selecionarCandidatura: jest.fn(),
}));
jest.mock('../../services/prestadorService', () => ({
  adicionarServicoPrestador: jest.fn(),
  atualizarServicoPrestador: jest.fn(),
}));
jest.mock('../../services/propostaService', () => ({
  avaliarPrestador: jest.fn(),
  buscarContatoWhatsApp: jest.fn(),
  enviarProposta: jest.fn(),
}));

const digitar = (placeholder: string | RegExp, texto: string) =>
  fireEvent.changeText(screen.getByPlaceholderText(placeholder), texto);
/** Toca no último elemento com o texto: títulos de tela repetem o texto do botão. */
const tocar = (texto: string) =>
  act(async () => void fireEvent.press(screen.getAllByText(texto).at(-1)!));

let alerta: jest.SpyInstance;
beforeEach(() => {
  mockParams = {};
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('Publicar demanda', () => {
  const campoEndereco = 'Ex.: Rua das Flores, 123, apto. 202';
  const enderecoManual = 'Rua A, 10, Rio Vermelho, Salvador - BA';
  const montar = async () => {
    render(<PublicarScreen />);
    await act(async () => undefined);
  };
  const preencher = async (orcamento = '', localizacao = enderecoManual) => {
    await tocar('Selecione a categoria');
    await tocar('Elétrica');
    digitar(/^Ex: Troca/, ' Trocar lâmpada ');
    digitar(/^Descreva com detalhes/, 'Trocar a lâmpada da sala');
    digitar('R$ 0,00', orcamento);
    digitar(campoEndereco, localizacao);
  };

  beforeEach(() => {
    jest.mocked(buscarCategorias).mockResolvedValue([{ id: 3, nome: 'Elétrica' }]);
    jest.mocked(publicarDemanda).mockResolvedValue({ id: 1 } as never);
  });

  it('publica pelo endereço digitado sem pedir localização e volta ao início', async () => {
    await montar();
    await preencher('1.500,50');
    await tocar('Urgente');
    await tocar('Publicar demanda');
    expect(publicarDemanda).toHaveBeenCalledWith({
      categoriaId: 3, titulo: 'Trocar lâmpada', descricao: 'Trocar a lâmpada da sala',
      localizacao: enderecoManual, urgencia: 'URGENTE',
      orcamento: 1500.5, fotos: [],
    });
    expect(obterLocalizacaoDetalhadaAtual).not.toHaveBeenCalled();
    expect(getAddressByCep).not.toHaveBeenCalled();
    alerta.mock.calls[0][2][0].onPress();
    expect(mockRouter.replace).toHaveBeenCalledWith('/(tabs)/home');
  });

  it('resolve um CEP e publica sem GPS', async () => {
    jest.mocked(getAddressByCep).mockResolvedValueOnce({
      cep: '41950-320', rua: 'Rua B', bairro: 'Rio Vermelho', cidade: 'Salvador', estado: 'BA',
    });
    await montar();
    await preencher('', '41950-320');
    await tocar('Publicar demanda');
    expect(getAddressByCep).toHaveBeenCalledWith('41950320');
    expect(publicarDemanda).toHaveBeenCalledWith(expect.objectContaining({
      localizacao: 'Rua B, Rio Vermelho, Salvador - BA, CEP 41950-320',
    }));
    expect(obterLocalizacaoDetalhadaAtual).not.toHaveBeenCalled();
  });

  it('mantém o CEP digitado quando a consulta falha e permite usar um endereço', async () => {
    jest.mocked(getAddressByCep).mockRejectedValueOnce(new Error('CEP não encontrado.'));
    await montar();
    await preencher('', '41950-320');
    await tocar('Publicar demanda');
    expect(screen.getByText(/CEP não encontrado/)).toBeTruthy();
    expect(screen.getByDisplayValue('41950-320')).toBeTruthy();
    expect(publicarDemanda).not.toHaveBeenCalled();
    digitar(campoEndereco, enderecoManual);
    await tocar('Publicar demanda');
    expect(publicarDemanda).toHaveBeenCalledWith(expect.objectContaining({ localizacao: enderecoManual }));
  });

  it('mostra o campo de CEP ou endereço sem oferecer a localização do aparelho', async () => {
    await montar();
    expect(screen.getByPlaceholderText(campoEndereco)).toBeTruthy();
    expect(screen.queryByText('Usar localização aproximada')).toBeNull();
    expect(obterLocalizacaoDetalhadaAtual).not.toHaveBeenCalled();
  });

  // Defeito conhecido: "1.500" é enviado como 1,5 em vez de 1500.
  // Quando for corrigido, este teste falhará: troque it.failing por it.
  it.failing('entende o ponto como separador de milhar no orçamento', async () => {
    await montar();
    await preencher('1.500');
    await tocar('Publicar demanda');
    expect(publicarDemanda).toHaveBeenCalledWith(expect.objectContaining({ orcamento: 1500 }));
  });

  it('aponta os campos obrigatórios', async () => {
    await montar();
    await tocar('Publicar demanda');
    ['Selecione uma categoria válida.', 'O título é obrigatório.', 'A descrição é obrigatória.'].forEach((erro) =>
      expect(screen.getByText(erro)).toBeTruthy()
    );
    expect(publicarDemanda).not.toHaveBeenCalled();
  });

  it('recusa CEP ou endereço vazio e orçamento zero', async () => {
    await montar();
    await preencher('0', '');
    await tocar('Publicar demanda');
    expect(screen.getByText('Informe o CEP ou o endereço do serviço.')).toBeTruthy();
    expect(screen.getByText('O orçamento deve ser maior que zero.')).toBeTruthy();
    expect(publicarDemanda).not.toHaveBeenCalled();
  });

  it('mantém os dados se a publicação falhar', async () => {
    jest.mocked(publicarDemanda).mockRejectedValue(new Error('Fora do ar'));
    await montar();
    await preencher();
    await tocar('Publicar demanda');
    expect(screen.getByText('Fora do ar')).toBeTruthy();
    expect(screen.getByDisplayValue('Trocar a lâmpada da sala')).toBeTruthy();
  });

  it('permite recarregar as categorias', async () => {
    jest.mocked(buscarCategorias).mockRejectedValueOnce(new Error('Sem categorias'));
    await montar();
    expect(screen.getByText('Sem categorias')).toBeTruthy();
    await tocar('Tentar novamente');
    expect(screen.queryByText('Sem categorias')).toBeNull();
  });
});

describe('Enviar proposta', () => {
  const ENDERECO = 'Ex.: Rua das Flores, 123, apto. 202';
  beforeEach(() => {
    mockParams = {
      prestadorId: '7', professional: 'João', service: 'Pintura', serviceOptions: '["Pintura","Reboco"]',
      initialDescription: 'Pintar a sala toda', initialLocation: 'Rua A, 10', initialUrgency: 'Hoje',
    };
    mockAuth.user = { id: 1, telefone: '71982341675' };
    mockAuth.updatePhone.mockResolvedValue(undefined);
    jest.mocked(enviarProposta).mockResolvedValue(undefined);
    jest.mocked(getAddressByCep).mockResolvedValue({
      cep: '41950320', rua: 'Rua B', bairro: 'Rio Vermelho', cidade: 'Salvador', estado: 'BA',
    });
  });

  const enviada = {
    prestadorId: 7, tipoServico: 'Pintura', descricao: 'Pintar a sala toda',
    localizacao: 'Rua A, 10', urgencia: 'HOJE', foto: undefined,
  };
  const enderecoDoCep = 'Rua B, Rio Vermelho, Salvador - BA, CEP 41950-320';

  it('envia com os dados recebidos da tela anterior', async () => {
    render(<SendProposalScreen />);
    await tocar('Enviar proposta');
    expect(enviarProposta).toHaveBeenCalledWith(enviada);
    expect(screen.getByText('Proposta enviada!')).toBeTruthy();
  });

  it('envia pelo endereço digitado sem oferecer a localização do aparelho', async () => {
    render(<SendProposalScreen />);
    expect(screen.queryByText('Usar localização aproximada')).toBeNull();
    digitar(ENDERECO, 'Rua B, 20, Salvador - BA');
    await tocar('Enviar proposta');
    expect(enviarProposta).toHaveBeenCalledWith({ ...enviada, localizacao: 'Rua B, 20, Salvador - BA' });
    expect(getAddressByCep).not.toHaveBeenCalled();
    expect(obterLocalizacaoDetalhadaAtual).not.toHaveBeenCalled();
  });

  it('envia um serviço personalizado', async () => {
    render(<SendProposalScreen />);
    await tocar('Pintura');
    await tocar('Outros');
    await tocar('Enviar proposta');
    expect(screen.getByText('Informe qual tipo de serviço você precisa.')).toBeTruthy();
    digitar('Ex: Montagem de móveis', 'Textura');
    await tocar('Enviar proposta');
    expect(enviarProposta).toHaveBeenCalledWith({ ...enviada, tipoServico: 'Textura' });
  });

  it('troca o CEP pelo endereço completo', async () => {
    render(<SendProposalScreen />);
    digitar(ENDERECO, '41950-320');
    await tocar('Enviar proposta');
    expect(getAddressByCep).toHaveBeenCalledWith('41950320');
    expect(enviarProposta).toHaveBeenCalledWith({ ...enviada, localizacao: enderecoDoCep });
  });

  it('não envia se a consulta do CEP falhar', async () => {
    jest.mocked(getAddressByCep).mockRejectedValue(new Error('CEP não encontrado'));
    render(<SendProposalScreen />);
    digitar(ENDERECO, '41950320');
    await tocar('Enviar proposta');
    expect(screen.getByText('CEP não encontrado')).toBeTruthy();
    expect(enviarProposta).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'A localização do serviço é obrigatória.'],
    ['4195', 'Informe um CEP com 8 números ou digite o endereço completo.'],
    ['Rua', 'Informe um endereço válido.'],
  ])('valida a localização "%s"', async (localizacao, erro) => {
    render(<SendProposalScreen />);
    digitar(ENDERECO, localizacao);
    await tocar('Enviar proposta');
    expect(screen.getByText(erro)).toBeTruthy();
    expect(enviarProposta).not.toHaveBeenCalled();
  });

  it('pede o celular antes de enviar e preserva o endereço do CEP', async () => {
    mockAuth.user = { id: 1, telefone: null };
    render(<SendProposalScreen />);
    digitar(ENDERECO, '41950320');
    await tocar('Enviar proposta');
    expect(enviarProposta).not.toHaveBeenCalled();

    await tocar('Salvar e enviar proposta');
    expect(screen.getByText('Informe seu celular com DDD.')).toBeTruthy();

    digitar('DDD + número do celular', ' 71982341675 ');
    await tocar('Salvar e enviar proposta');
    expect(mockAuth.updatePhone).toHaveBeenCalledWith('71982341675');
    expect(enviarProposta).toHaveBeenCalledWith({ ...enviada, localizacao: enderecoDoCep });
  });

  it.each([
    ['prestador inválido', () => (mockParams.prestadorId = 'x'), 'Prestador não identificado. Volte e tente novamente.'],
    ['usuário ausente', () => (mockAuth.user = null), 'Entre na sua conta para enviar uma proposta.'],
    ['erro da API', () => jest.mocked(enviarProposta).mockRejectedValue(new Error('Falhou')), 'Falhou'],
  ])('informa %s', async (_caso, preparar, erro) => {
    preparar();
    render(<SendProposalScreen />);
    await tocar('Enviar proposta');
    expect(screen.getByText(erro)).toBeTruthy();
    expect(screen.queryByText('Proposta enviada!')).toBeNull();
  });
});

describe('Candidatos da demanda', () => {
  const candidato = (id: number, status: string) => ({
    id, status, demandaId: 9, prestadorId: id + 100, nomePrestador: `Prestador ${id}`, fotoPerfilUrl: null,
    mensagem: 'Posso ir', valor: 350, mediaAvaliacoes: 4.5, totalAvaliacoes: 2, criadaEm: '',
  });
  const dados = (status: string, candidaturas: object[]) =>
    ({ demandaId: 9, titulo: 'Trocar lâmpada', status, candidaturas }) as never;
  const montar = async () => {
    render(<DemandCandidatesScreen />);
    await act(async () => undefined);
  };
  beforeEach(() => (mockParams = { id: '9' }));

  it('seleciona somente após a confirmação e recarrega', async () => {
    jest.mocked(buscarCandidaturasDaDemanda)
      .mockResolvedValueOnce(dados('ABERTA', [candidato(1, 'PENDENTE')]))
      .mockResolvedValueOnce(dados('EM_ANDAMENTO', [candidato(1, 'ACEITA')]));
    await montar();
    await tocar('Selecionar prestador');
    expect(screen.getByText(/^Deseja escolher Prestador 1 por .*350,00/)).toBeTruthy();
    expect(selecionarCandidatura).not.toHaveBeenCalled();
    await tocar('Selecionar');
    expect(selecionarCandidatura).toHaveBeenCalledWith(9, 1);
    expect(screen.getByText('Selecionado')).toBeTruthy();
    expect(screen.queryByText('Selecionar prestador')).toBeNull();
  });

  it('abre o WhatsApp do selecionado', async () => {
    jest.mocked(buscarCandidaturasDaDemanda).mockResolvedValue(dados('EM_ANDAMENTO', [candidato(1, 'ACEITA')]));
    jest.mocked(buscarContatoWhatsApp).mockResolvedValue({ whatsappUrl: 'https://wa.me/1' } as never);
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await montar();
    await tocar('Conversar no WhatsApp');
    expect(abrir).toHaveBeenCalledWith('https://wa.me/1');
  });

  it('mostra lista vazia', async () => {
    jest.mocked(buscarCandidaturasDaDemanda).mockResolvedValue(dados('ABERTA', []));
    await montar();
    expect(screen.getByText('Nenhum candidato ainda')).toBeTruthy();
  });

  it('mostra erro e permite tentar de novo', async () => {
    jest.mocked(buscarCandidaturasDaDemanda)
      .mockRejectedValueOnce(new Error('Fora do ar'))
      .mockResolvedValueOnce(dados('ABERTA', []));
    await montar();
    expect(screen.getByText('Fora do ar')).toBeTruthy();
    await tocar('Tentar novamente');
    expect(screen.getByText('Nenhum candidato ainda')).toBeTruthy();
  });

  it('recusa id inválido sem consultar a API', async () => {
    mockParams = { id: '9abc' };
    await montar();
    expect(screen.getByText('Demanda inválida.')).toBeTruthy();
    expect(buscarCandidaturasDaDemanda).not.toHaveBeenCalled();
  });
});

describe('Avaliação', () => {
  // As estrelas não têm rótulo de acessibilidade; o primeiro botão da tela é "Voltar".
  const darNota = (nota: number) =>
    fireEvent.press(screen.UNSAFE_getAllByType(TouchableOpacity)[nota]);

  beforeEach(() => {
    mockParams = { professional: 'João Souza', propostaId: '4' };
    jest.mocked(avaliarPrestador).mockResolvedValue({} as never);
  });

  it('exige nota e envia a avaliação', async () => {
    render(<ReviewScreen />);
    expect(screen.getByText('JS')).toBeTruthy();
    await tocar('Enviar avaliação');
    expect(avaliarPrestador).not.toHaveBeenCalled();
    darNota(4);
    digitar(/^Compartilhe/, ' Muito bom ');
    await tocar('Enviar avaliação');
    expect(avaliarPrestador).toHaveBeenCalledWith(4, { nota: 4, destaque: null, comentario: 'Muito bom' });
    expect(alerta).toHaveBeenCalledWith('Avaliação enviada!', expect.any(String), expect.any(Array));
  });

  it('informa serviço não identificado', async () => {
    mockParams = {};
    render(<ReviewScreen />);
    darNota(5);
    await tocar('Enviar avaliação');
    expect(screen.getByText('Não foi possível identificar o serviço avaliado.')).toBeTruthy();
    expect(avaliarPrestador).not.toHaveBeenCalled();
  });
});

describe('Serviço do prestador', () => {
  const preencher = (valor: string) => {
    digitar('Ex.: Instalação de ventilador', 'Pintura');
    digitar(/^Explique de forma simples/, 'Parede interna');
    digitar('R$ 0,00', valor);
  };

  it.each([['1.500,50', 1500.5], ['80', 80], ['', 0]])('adiciona com valor "%s"', async (valor, esperado) => {
    render(<AddProfessionalServiceScreen />);
    preencher(valor);
    await tocar('Adicionar serviço');
    expect(adicionarServicoPrestador).toHaveBeenCalledWith({ titulo: 'Pintura', descricao: 'Parede interna', valor: esperado });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('recusa valor inválido e campos vazios', async () => {
    render(<AddProfessionalServiceScreen />);
    digitar('R$ 0,00', '1,234');
    await tocar('Adicionar serviço');
    expect(screen.getByText('Informe o título do serviço.')).toBeTruthy();
    expect(screen.getByText(/^Informe um valor válido/)).toBeTruthy();
    expect(adicionarServicoPrestador).not.toHaveBeenCalled();
  });

  it('edita um serviço existente', async () => {
    mockParams = { serviceId: '3', titulo: 'Pintura', descricao: 'Parede', valor: '99.9' };
    render(<AddProfessionalServiceScreen />);
    expect(screen.getByDisplayValue('99,90')).toBeTruthy();
    await tocar('Salvar alterações');
    expect(atualizarServicoPrestador).toHaveBeenCalledWith(3, { titulo: 'Pintura', descricao: 'Parede', valor: 99.9 });
  });

  it('mostra o erro da API sem sair da tela', async () => {
    jest.mocked(adicionarServicoPrestador).mockRejectedValueOnce(new Error('Limite atingido'));
    render(<AddProfessionalServiceScreen />);
    preencher('10');
    await tocar('Adicionar serviço');
    expect(screen.getByText('Limite atingido')).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
