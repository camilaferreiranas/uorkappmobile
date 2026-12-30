import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import PerfilScreen from "../../app/(tabs)/perfil";
import ProfessionalProfileScreen from "../../app/professional-profile";
import { DeleteAccountModal } from "../../components/ui/delete-account-modal";

const mockRouter = { replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() };
const mockLogout = jest.fn(async () => undefined);
const mockSincronizarPrestador = jest.fn(async () => undefined);
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (callback: () => void) => jest.requireActual("react").useEffect(callback, [callback]),
}));
jest.mock("expo-image", () => ({ Image: () => null }));
jest.mock("../../components/ui/professional-nav-bar", () => ({ ProfessionalNavBar: () => null }));
jest.mock("../../contexts/auth-context", () => ({
  useAuth: () => ({ user: { nome: "Ana", sobrenome: "Teste" }, logout: mockLogout }),
}));
jest.mock("../../contexts/notification-context", () => ({
  useNotifications: () => ({ sincronizarPrestador: mockSincronizarPrestador }),
}));
jest.mock("../../services/token-storage", () => ({
  getToken: async () => ({ accessToken: "jwt-de-teste", expiresAt: Date.now() + 60_000 }),
}));
jest.mock("../../services/prestadorService", () => ({
  buscarMeuPerfilPrestador: async () => ({
    nome: "Ana", sobrenome: "Teste", categorias: [], servicos: [], fotosPortfolio: [],
    mediaAvaliacoes: 0, totalGanho: 0, taxaConclusao: 0,
  }),
}));

let api: jest.SpyInstance;
const responder = (status: number, body?: unknown) => ({ status, json: async () => body } as Response);

beforeEach(() => { api = jest.spyOn(global, "fetch"); });
afterEach(() => { api.mockRestore(); });

it.each([
  [PerfilScreen, "CLIENTE", "Excluir minha conta", "Conta não excluída"],
  [ProfessionalProfileScreen, "PRESTADOR", "Excluir perfil profissional", "Perfil profissional não excluído"],
] as const)("mostra o modal de bloqueio no perfil %p", async (Perfil, escopo, botao, titulo) => {
  api.mockResolvedValueOnce(responder(409));
  render(<Perfil />);
  fireEvent.press(await screen.findByText(botao));
  expect(await screen.findByText(titulo)).toBeTruthy();
  expect(screen.getByText(/serviço(?: como prestador)? em andamento ou aguardando confirmação/)).toBeTruthy();
  expect(screen.queryByLabelText("Senha atual")).toBeNull();
  fireEvent.press(screen.getByText("Entendi"));
  expect(api).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledWith(expect.stringContaining(`/usuario/perfil/exclusao/${escopo}`), {
    method: "GET", headers: { Authorization: "Bearer jwt-de-teste" },
  });
  expect(mockLogout).not.toHaveBeenCalled();
});

it("envia confirmação com senha e encerra a sessão depois do sucesso", async () => {
  api.mockResolvedValueOnce(responder(204)).mockResolvedValueOnce(responder(204));
  render(<PerfilScreen />);
  fireEvent.press(await screen.findByText("Excluir minha conta"));
  fireEvent.changeText(await screen.findByLabelText("Senha atual"), "senha-de-teste");
  fireEvent.press(screen.getByText("Excluir conta"));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/login"));
  expect(mockLogout).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenLastCalledWith(expect.stringContaining("/usuario/perfil/exclusao/CLIENTE"), {
    method: "POST",
    headers: { Authorization: "Bearer jwt-de-teste", "Content-Type": "application/json" },
    body: JSON.stringify({ senha: "senha-de-teste" }),
  });
});

it("exclui somente o perfil profissional e volta ao início sem encerrar a sessão", async () => {
  api.mockResolvedValueOnce(responder(204)).mockResolvedValueOnce(responder(204));
  render(<ProfessionalProfileScreen />);
  fireEvent.press(await screen.findByText("Excluir perfil profissional"));
  expect(await screen.findByText(/continua com acesso à sua conta de cliente/)).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Senha atual"), "senha-de-teste");
  fireEvent.press(screen.getByText("Excluir perfil"));
  await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith("/(tabs)/home"));
  expect(mockLogout).not.toHaveBeenCalled();
  expect(mockRouter.replace).not.toHaveBeenCalledWith("/login");
  expect(mockSincronizarPrestador).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenLastCalledWith(expect.stringContaining("/usuario/perfil/exclusao/PRESTADOR"), {
    method: "POST",
    headers: { Authorization: "Bearer jwt-de-teste", "Content-Type": "application/json" },
    body: JSON.stringify({ senha: "senha-de-teste" }),
  });
});

it("não encerra a sessão se um serviço começar antes da confirmação", async () => {
  api.mockResolvedValueOnce(responder(204)).mockResolvedValueOnce(responder(409));
  const excluida = jest.fn();
  render(<DeleteAccountModal visible escopo="CLIENTE" onClose={jest.fn()} onDeleted={excluida} />);
  fireEvent.changeText(await screen.findByLabelText("Senha atual"), "senha-de-teste");
  fireEvent.press(screen.getByText("Excluir conta"));
  expect(await screen.findByText("Conta não excluída")).toBeTruthy();
  expect(excluida).not.toHaveBeenCalled();
});

it("mostra senha incorreta no modal sem excluir a conta", async () => {
  api.mockResolvedValueOnce(responder(204))
    .mockResolvedValueOnce(responder(401, { erros: ["A senha informada está incorreta."] }));
  const excluida = jest.fn();
  render(<DeleteAccountModal visible escopo="CLIENTE" onClose={jest.fn()} onDeleted={excluida} />);
  fireEvent.changeText(await screen.findByLabelText("Senha atual"), "senha-errada");
  await act(async () => fireEvent.press(screen.getByText("Excluir conta")));
  expect(screen.getByText("A senha informada está incorreta.")).toBeTruthy();
  expect(excluida).not.toHaveBeenCalled();
});
