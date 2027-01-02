import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Linking, PermissionsAndroid, Platform } from "react-native";
import { API_URL } from "./api_url";
import { getToken } from "./token-storage";

export interface Coordenadas {
  latitude: number;
  longitude: number;
}

export interface LocalizacaoDetalhada extends Coordenadas {
  descricao: string;
}

interface LocalizacaoSalva extends Coordenadas {
  capturadaEm: number;
}

const LOCALIZACAO_KEY = "ultima_localizacao_aproximada";
const CELULAS_POR_GRAU = 32;
const LOCALIZACAO_VALIDADE_MS = 15 * 60 * 1000;
const SINCRONIZACAO_VALIDADE_MS = 5 * 60 * 1000;
const VERIFICACAO_PERMISSAO_TIMEOUT_MS = 1500;
const SINCRONIZACAO_BUSCA_TIMEOUT_MS = 6000;
let ultimaSincronizacao = 0;
let sincronizacaoEmAndamento: Promise<boolean> | null = null;

async function aguardarComLimite<T>(
  operacao: Promise<T>,
  tempoLimiteMs: number,
  valorPadrao: T
): Promise<T> {
  return Promise.race([
    operacao,
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(valorPadrao), tempoLimiteMs);
    }),
  ]);
}

async function lerLocalizacaoSalva(): Promise<LocalizacaoSalva | null> {
  try {
    const value =
      Platform.OS === "web"
        ? localStorage.getItem(LOCALIZACAO_KEY)
        : await AsyncStorage.getItem(LOCALIZACAO_KEY);

    if (!value) return null;

    const localizacao: LocalizacaoSalva = JSON.parse(value);
    const coordenadasValidas =
      Number.isFinite(localizacao.latitude) &&
      localizacao.latitude >= -90 &&
      localizacao.latitude <= 90 &&
      Number.isFinite(localizacao.longitude) &&
      localizacao.longitude >= -180 &&
      localizacao.longitude <= 180 &&
      Number.isFinite(localizacao.capturadaEm);

    if (!coordenadasValidas) return null;

    return localizacao;
  } catch {
    return null;
  }
}

async function salvarLocalizacao(localizacao: LocalizacaoSalva): Promise<void> {
  const value = JSON.stringify(localizacao);

  if (Platform.OS === "web") {
    localStorage.setItem(LOCALIZACAO_KEY, value);
    return;
  }

  await AsyncStorage.setItem(LOCALIZACAO_KEY, value);
}

async function solicitarPermissaoAproximada(): Promise<"concedida" | "negada" | "bloqueada"> {
  if (Platform.OS === "android") {
    // O pedido padrão do Expo inclui ACCESS_FINE_LOCATION no Android.
    const resposta = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION
    );
    if (resposta === PermissionsAndroid.RESULTS.GRANTED) return "concedida";
    return resposta === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? "bloqueada" : "negada";
  }

  const permissao = await Location.requestForegroundPermissionsAsync();
  return permissao.status === Location.PermissionStatus.GRANTED
    ? "concedida"
    : permissao.canAskAgain ? "negada" : "bloqueada";
}

function aproximarCoordenada(valor: number): number {
  return Math.round(valor * CELULAS_POR_GRAU) / CELULAS_POR_GRAU;
}

export async function obterLocalizacaoAtual(solicitarPermissao = true): Promise<Coordenadas | null> {
  try {
    const permissaoAtual = await Location.getForegroundPermissionsAsync();
    if (
      permissaoAtual.status !== Location.PermissionStatus.GRANTED &&
      (!solicitarPermissao || await solicitarPermissaoAproximada() !== "concedida")
    ) {
      return null;
    }
  } catch (error) {
    console.warn("Não foi possível solicitar a permissão de localização:", error);
    return null;
  }

  const localizacaoSalva = await lerLocalizacaoSalva();

  if (
    localizacaoSalva &&
    Date.now() - localizacaoSalva.capturadaEm < LOCALIZACAO_VALIDADE_MS
  ) {
    return {
      latitude: localizacaoSalva.latitude,
      longitude: localizacaoSalva.longitude,
    };
  }

  try {
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
      mayShowUserSettingsDialog: false,
    });
    const localizacaoAtual: LocalizacaoSalva = {
      latitude: aproximarCoordenada(location.coords.latitude),
      longitude: aproximarCoordenada(location.coords.longitude),
      capturadaEm: Date.now(),
    };

    try {
      await salvarLocalizacao(localizacaoAtual);
    } catch (error) {
      console.warn("Não foi possível salvar a localização no dispositivo:", error);
    }

    return {
      latitude: localizacaoAtual.latitude,
      longitude: localizacaoAtual.longitude,
    };
  } catch (error) {
    console.warn("Não foi possível obter a localização atual:", error);
    return null;
  }
}

export async function obterLocalizacaoDetalhadaAtual(): Promise<LocalizacaoDetalhada | null> {
  const coordenadas = await obterLocalizacaoAtual();
  if (!coordenadas) return null;

  try {
    const [endereco] = await Location.reverseGeocodeAsync(coordenadas);
    const descricao = endereco
      ? [
          endereco.district,
          endereco.city,
          endereco.region,
        ]
          .filter((parte): parte is string => Boolean(parte?.trim()))
          .join(", ")
      : "";

    return descricao ? { ...coordenadas, descricao } : null;
  } catch {
    return null;
  }
}

export async function sincronizarLocalizacaoUsuario(
  forcar = false,
  solicitarPermissao = true
): Promise<boolean> {
  if (!forcar && Date.now() - ultimaSincronizacao < SINCRONIZACAO_VALIDADE_MS) {
    return true;
  }
  if (sincronizacaoEmAndamento) return sincronizacaoEmAndamento;

  sincronizacaoEmAndamento = (async () => {
    const [localizacao, storedToken] = await Promise.all([
      obterLocalizacaoAtual(solicitarPermissao),
      getToken(),
    ]);
    if (!localizacao) return false;
    if (!storedToken || storedToken.expiresAt <= Date.now()) {
      throw new Error("Sessão expirada. Entre novamente.");
    }

    const response = await fetch(`${API_URL}/localizacoes/me`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${storedToken.accessToken}`,
      },
      body: JSON.stringify(localizacao),
    });
    const json = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        json?.erros?.[0] ??
          json?.message ??
          "Não foi possível atualizar sua localização."
      );
    }

    ultimaSincronizacao = Date.now();
    return true;
  })();

  try {
    return await sincronizacaoEmAndamento;
  } finally {
    sincronizacaoEmAndamento = null;
  }
}

export async function sincronizarLocalizacaoParaBusca(): Promise<boolean> {
  try {
    const permissao = await aguardarComLimite(
      Location.getForegroundPermissionsAsync(),
      VERIFICACAO_PERMISSAO_TIMEOUT_MS,
      null
    );

    if (permissao?.status !== Location.PermissionStatus.GRANTED) {
      return false;
    }

    return await aguardarComLimite(
      sincronizarLocalizacaoUsuario(false, false),
      SINCRONIZACAO_BUSCA_TIMEOUT_MS,
      false
    );
  } catch (error) {
    console.warn("A busca seguirá sem o filtro de localização:", error);
    return false;
  }
}

export type ResultadoPermissaoLocalizacao =
  | "concedida"
  | "negada"
  | "configuracoes";

export async function solicitarOuAbrirConfiguracoesLocalizacao(): Promise<ResultadoPermissaoLocalizacao> {
  try {
    const permissaoAtual = await Location.getForegroundPermissionsAsync();
    if (permissaoAtual.status === Location.PermissionStatus.GRANTED) {
      return (await sincronizarLocalizacaoUsuario(true)) ? "concedida" : "negada";
    }

    if (!permissaoAtual.canAskAgain) {
      await Linking.openSettings();
      return "configuracoes";
    }

    const permissao = await solicitarPermissaoAproximada();
    if (permissao === "bloqueada") {
      await Linking.openSettings();
      return "configuracoes";
    }
    if (permissao === "negada") {
      return "negada";
    }

    return (await sincronizarLocalizacaoUsuario(true)) ? "concedida" : "negada";
  } catch (error) {
    console.warn("Não foi possível solicitar a permissão de localização:", error);
    return "negada";
  }
}
