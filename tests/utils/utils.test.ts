import { contemConteudoOfensivo, validarConteudoPublico } from '../../utils/content-moderation';
import { formatarDataNotificacao } from '../../utils/date-time';
import { getInitials } from '../../utils/get-initials';
import { erroTelefoneBrasileiro } from '../../utils/validar-telefone';

describe('contemConteudoOfensivo', () => {
  it.each([undefined, null, '', '   '])('aceita valor vazio: %p', (valor) => {
    expect(contemConteudoOfensivo(valor)).toBe(false);
  });

  it.each(['Instalação de ventilador', 'Troca de 4 lâmpadas por R$ 150', 'Criação de rolinhas'])(
    'aceita texto legítimo: %s',
    (texto) => expect(contemConteudoOfensivo(texto)).toBe(false)
  );

  it.each([
    ['termo direto', 'serviço de bosta'],
    ['maiúsculas', 'BABACA'],
    ['números no lugar de letras', 'b0st4'],
    ['símbolos no lugar de letras', 'b@b@ca'],
    ['letras repetidas', 'babacaaaa'],
    ['pontuação entre as letras', 'b.o.s.t.a'],
    ['diminutivo', 'bostinha'],
  ])('bloqueia %s', (_caso, texto) => {
    expect(contemConteudoOfensivo(texto)).toBe(true);
  });
});

describe('validarConteudoPublico', () => {
  it('informa o primeiro campo inválido', () => {
    expect(() =>
      validarConteudoPublico([
        { nome: 'título', valor: 'Pintura' },
        { nome: 'descrição', valor: 'babaca' },
      ])
    ).toThrow('O campo descrição contém termos não permitidos.');
  });

  it('não lança erro quando os campos são válidos', () => {
    expect(() => validarConteudoPublico([{ nome: 'título', valor: 'Pintura' }])).not.toThrow();
  });
});

describe('erroTelefoneBrasileiro', () => {
  const INVALIDO = 'Informe um celular brasileiro válido com DDD.';
  const REPETITIVO = 'Telefone com sequência repetitiva ou numérica não é permitido.';

  it.each(['', '  ', '71982341675', '(71) 98234-1675', '+55 71 98234-1675'])(
    'aceita "%s"',
    (telefone) => expect(erroTelefoneBrasileiro(telefone)).toBe('')
  );

  it.each([
    ['letras', '71 98234-abcd'],
    ['telefone fixo', '7133224567'],
    ['DDD inexistente', '20982341675'],
    ['número curto', '7198234167'],
  ])('rejeita %s', (_caso, telefone) => {
    expect(erroTelefoneBrasileiro(telefone)).toBe(INVALIDO);
  });

  it.each([
    ['dígito repetido', '71988888888'],
    ['bloco repetido', '71912121212'],
    ['sequência crescente', '71912345678'],
    ['sequência decrescente', '71987654321'],
  ])('rejeita %s', (_caso, telefone) => {
    expect(erroTelefoneBrasileiro(telefone)).toBe(REPETITIVO);
  });
});

describe('formatarDataNotificacao', () => {
  it.each(['2026-08-10T15:30:00', '2026-08-10T15:30:00Z', '2026-08-10T12:30:00-03:00'])(
    'converte %s para o horário local',
    (valor) => expect(formatarDataNotificacao(valor)).toBe('10/08, 12:30')
  );

  it('trata data inválida', () => {
    expect(formatarDataNotificacao('ontem')).toBe('Data indisponível');
  });
});

describe('getInitials', () => {
  it.each([
    ['ana', 'silva', 'AS'],
    [' ana ', undefined, 'A'],
    [undefined, undefined, '?'],
  ])('%p + %p => %s', (nome, sobrenome, esperado) => {
    expect(getInitials(nome, sobrenome)).toBe(esperado);
  });
});
