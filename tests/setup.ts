// Nenhum teste pode alcançar a API real.
jest.mock('../services/api_url', () => ({ API_URL: 'https://api.example.test' }));

// As fontes de ícones carregam de forma assíncrona e não interessam aos testes.
jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.reject(new Error('fetch não simulado no teste')));
});
