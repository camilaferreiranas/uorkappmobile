import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { PillGroup } from '../../components/ui/pill-group';
import { Select } from '../../components/ui/select';
import { StarRating } from '../../components/ui/star-rating';

describe('Button', () => {
  it('aciona onPress', () => {
    const onPress = jest.fn();
    render(<Button title="Salvar" onPress={onPress} />);
    fireEvent.press(screen.getByText('Salvar'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([{ disabled: true }, { loading: true }])('não aciona com %j', (props) => {
    const onPress = jest.fn();
    render(<Button title="Salvar" testID="botao" onPress={onPress} {...props} />);
    fireEvent.press(screen.getByTestId('botao'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.queryByText('Salvar') === null).toBe('loading' in props);
  });
});

describe('Input', () => {
  it('mostra rótulo e erro', () => {
    render(<Input label="E-mail" error="Inválido" />);
    expect(screen.getByText('E-mail')).toBeTruthy();
    expect(screen.getByText('Inválido')).toBeTruthy();
  });

  it('alterna a visibilidade da senha', () => {
    render(<Input placeholder="Senha" passwordToggle />);
    const oculto = () => screen.getByPlaceholderText('Senha').props.secureTextEntry;
    expect(oculto()).toBe(true);
    fireEvent.press(screen.getByLabelText('Mostrar senha'));
    expect(oculto()).toBe(false);
    fireEvent.press(screen.getByLabelText('Ocultar senha'));
    expect(oculto()).toBe(true);
  });

  it('repassa foco e desfoque', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    render(<Input placeholder="Nome" onFocus={onFocus} onBlur={onBlur} />);
    fireEvent(screen.getByPlaceholderText('Nome'), 'focus');
    fireEvent(screen.getByPlaceholderText('Nome'), 'blur');
    expect(onFocus).toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalled();
  });
});

it('Select abre, seleciona e fecha', () => {
  const onSelect = jest.fn();
  render(<Select value="" placeholder="Escolha" options={['A', 'B']} onSelect={onSelect} />);
  expect(screen.queryByText('B')).toBeNull();
  fireEvent.press(screen.getByText('Escolha'));
  fireEvent.press(screen.getByText('B'));
  expect(onSelect).toHaveBeenCalledWith('B');
  expect(screen.queryByText('B')).toBeNull();
});

it('PillGroup informa a opção escolhida', () => {
  const onSelect = jest.fn();
  render(<PillGroup options={['Normal', 'Urgente']} value="Normal" onSelect={onSelect} />);
  fireEvent.press(screen.getByText('Urgente'));
  expect(onSelect).toHaveBeenCalledWith('Urgente');
});

it.each([[0, 'Selecione uma nota'], [1, 'Péssimo'], [5, 'Excelente!']])(
  'StarRating %i mostra "%s"',
  (nota, texto) => {
    render(<StarRating rating={nota} onRatingChange={jest.fn()} />);
    expect(screen.getByText(texto)).toBeTruthy();
  }
);
