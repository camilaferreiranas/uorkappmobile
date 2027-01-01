import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Input } from "../../components/ui/input";
import { Colors, Radius } from "../../constants/theme";
import {
  buscarCategorias,
  type Categoria,
} from "../../services/categoriaService";
import { getAddressByCep } from "../../services/api";
import { cadastrarPrestador } from "../../services/prestadorService";

type Etapa = 1 | 2 | 3;

const ETAPAS: Record<Etapa, { titulo: string; subtitulo: string }> = {
  1: {
    titulo: "O que você faz?",
    subtitulo:
      "Escolha sua categoria principal. Dá para incluir outras depois.",
  },
  2: {
    titulo: "Conte sobre você",
    subtitulo:
      "Escreva uma breve apresentação para os clientes conhecerem seu trabalho.",
  },
  3: {
    titulo: "Onde você atende?",
    subtitulo:
      "Informe o endereço usado como referência para oferecer seus serviços.",
  },
};

function iconeCategoria(nome: string): React.ComponentProps<
  typeof MaterialIcons
>["name"] {
  const n = nome.toLowerCase();
  if (n.includes("eletr")) return "live-tv";
  if (
    n.includes("beleza") ||
    n.includes("cabel") ||
    n.includes("estétic") ||
    n.includes("estetic")
  )
    return "content-cut";
  if (n.includes("limpeza") || n.includes("faxina")) return "cleaning-services";
  if (n.includes("pintura")) return "format-paint";
  if (
    n.includes("instala") ||
    n.includes("elétric") ||
    n.includes("eletric")
  )
    return "electrical-services";
  if (n.includes("jardin") || n.includes("paisag")) return "yard";
  if (n.includes("reparo") || n.includes("manuten") || n.includes("conserto"))
    return "handyman";
  if (n.includes("evento") || n.includes("festa")) return "celebration";
  if (n.includes("serviço") || n.includes("servico")) return "build";
  return "work";
}

export default function ProfessionalRegistrationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [descricao, setDescricao] = useState("");
  const [etapa, setEtapa] = useState<Etapa>(1);
  const [cep, setCep] = useState("");
  const [rua, setRua] = useState("");
  const [numero, setNumero] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [consultandoCep, setConsultandoCep] = useState(false);
  const [cepErro, setCepErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const carregarCategorias = useCallback(async () => {
    setCarregando(true);
    setErro("");

    try {
      const resultado = await buscarCategorias();
      setCategorias(
        [...resultado].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      );
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar as categorias."
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregarCategorias();
  }, [carregarCategorias]);

  const cepNormalizado = cep.replace(/\D/g, "");

  useEffect(() => {
    if (etapa !== 3 || cepNormalizado.length !== 8) {
      setCepErro("");
      setConsultandoCep(false);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setConsultandoCep(true);
      setCepErro("");

      try {
        const endereco = await getAddressByCep(cepNormalizado);
        if (!active) return;
        setRua(endereco.rua ?? "");
        setBairro(endereco.bairro ?? "");
        setCidade(endereco.cidade ?? "");
        setEstado(endereco.estado ?? "");
      } catch (error) {
        if (!active) return;
        setCepErro(
          error instanceof Error
            ? error.message
            : "Não foi possível consultar o CEP."
        );
      } finally {
        if (active) setConsultandoCep(false);
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cepNormalizado, etapa]);

  const enderecoErro = useMemo(() => {
    if (cepNormalizado.length !== 8) return "Informe um CEP com 8 números.";
    if (!rua.trim()) return "Informe a rua.";
    if (!numero.trim()) return "Informe o número.";
    if (!bairro.trim()) return "Informe o bairro.";
    if (!cidade.trim()) return "Informe a cidade.";
    if (estado.trim().length !== 2) return "Informe a sigla do estado.";
    return "";
  }, [bairro, cepNormalizado, cidade, estado, numero, rua]);

  function avancar() {
    if (etapa === 1) {
      if (categoriaId === null) {
        Alert.alert("Selecione uma categoria", "Escolha o tipo de serviço que você oferece.");
        return;
      }
      setEtapa(2);
      return;
    }

    if (etapa === 2) {
      if (!descricao.trim()) {
        Alert.alert("Informe sua descrição", "Conte brevemente como você trabalha.");
        return;
      }
      setEtapa(3);
    }
  }

  function voltar() {
    if (etapa > 1) {
      setEtapa((current) => (current - 1) as Etapa);
      return;
    }
    router.back();
  }

  function manterCampoVisivel() {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 250);
  }

  async function concluirCadastro() {
    if (categoriaId === null) {
      setEtapa(1);
      return;
    }

    if (!descricao.trim()) {
      setEtapa(2);
      return;
    }

    if (enderecoErro || cepErro) {
      Alert.alert("Revise o endereço", cepErro || enderecoErro);
      return;
    }

    try {
      setEnviando(true);
      await cadastrarPrestador({
        descricao: descricao.trim(),
        categoriasIds: [categoriaId],
        endereco: {
          cep: cepNormalizado,
          rua: rua.trim(),
          numero: numero.trim(),
          bairro: bairro.trim(),
          cidade: cidade.trim(),
          estado: estado.trim().toUpperCase(),
        },
      });
      Alert.alert("Cadastro concluído", "Seu perfil profissional está pronto.");
      router.replace("/professional-home");
    } catch (error) {
      Alert.alert(
        "Não foi possível concluir o cadastro",
        error instanceof Error ? error.message : "Tente novamente em alguns instantes."
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={voltar}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <MaterialIcons name="chevron-left" size={26} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Seu perfil profissional</Text>
      </View>

      <View style={styles.progressRow}>
        {([1, 2, 3] as Etapa[]).map((n) => (
          <View
            key={n}
            style={[styles.progressSegment, etapa >= n && styles.progressSegmentActive]}
          />
        ))}
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.container}
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.stepText}>Passo {etapa} de 3</Text>
          <Text style={styles.title}>{ETAPAS[etapa].titulo}</Text>
          <Text style={styles.subtitle}>{ETAPAS[etapa].subtitulo}</Text>

          {etapa === 1 ? (
            <>
              {carregando ? (
                <View style={styles.feedbackContainer}>
                  <ActivityIndicator color={Colors.primary} />
                  <Text style={styles.feedbackText}>Carregando categorias...</Text>
                </View>
              ) : erro ? (
                <View style={styles.feedbackContainer}>
                  <MaterialIcons name="error-outline" size={34} color={Colors.error} />
                  <Text style={styles.errorText}>{erro}</Text>
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={() => void carregarCategorias()}
                  >
                    <Text style={styles.retryButtonText}>Tentar novamente</Text>
                  </TouchableOpacity>
                </View>
              ) : categorias.length === 0 ? (
                <Text style={styles.errorText}>Nenhuma categoria está disponível.</Text>
              ) : (
                <View style={styles.categoriesGrid}>
                  {categorias.map((categoria) => {
                    const selecionada = categoria.id === categoriaId;
                    return (
                      <TouchableOpacity
                        key={categoria.id}
                        style={[
                          styles.categoryButton,
                          selecionada && styles.categoryButtonSelected,
                        ]}
                        onPress={() => setCategoriaId(categoria.id)}
                        activeOpacity={0.75}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: selecionada }}
                      >
                        <View
                          style={[
                            styles.categoryIconCircle,
                            selecionada && styles.categoryIconCircleSelected,
                          ]}
                        >
                          <MaterialIcons
                            name={iconeCategoria(categoria.nome)}
                            size={24}
                            color={Colors.primary}
                          />
                        </View>
                        <Text
                          style={styles.categoryButtonText}
                          numberOfLines={2}
                        >
                          {categoria.nome}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (carregando || categorias.length === 0 || categoriaId === null) &&
                    styles.submitButtonDisabled,
                ]}
                onPress={avancar}
                disabled={carregando || categorias.length === 0 || categoriaId === null}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <Text style={styles.submitButtonText}>Continuar</Text>
              </TouchableOpacity>
            </>
          ) : null}

          {etapa === 2 ? (
            <>
              <View style={styles.descriptionHeader}>
                <Text style={styles.fieldLabel}>Descrição profissional</Text>
                <Text style={styles.characterCount}>{descricao.length}/500</Text>
              </View>
              <TextInput
                style={styles.descriptionInput}
                value={descricao}
                onChangeText={setDescricao}
                onFocus={manterCampoVisivel}
                placeholder="Ex.: Trabalho com instalações e reparos há 5 anos..."
                placeholderTextColor={Colors.textSecondary}
                maxLength={500}
                multiline
                numberOfLines={7}
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={[styles.submitButton, !descricao.trim() && styles.submitButtonDisabled]}
                onPress={avancar}
                disabled={!descricao.trim()}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <Text style={styles.submitButtonText}>Continuar</Text>
              </TouchableOpacity>
            </>
          ) : null}

          {etapa === 3 ? (
            <>
              <Input
                label="CEP"
                labelStyle={styles.inputLabel}
                value={cep}
                onChangeText={(value) => setCep(value.replace(/\D/g, "").slice(0, 8))}
                placeholder="00000000"
                keyboardType="numeric"
                maxLength={8}
                error={cepErro}
                style={styles.input}
              />

              {consultandoCep ? (
                <View style={styles.cepLoading}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                  <Text style={styles.feedbackText}>Consultando CEP...</Text>
                </View>
              ) : null}

              <Input
                label="Rua"
                labelStyle={styles.inputLabel}
                value={rua}
                onChangeText={setRua}
                placeholder="Digite sua rua"
                autoCapitalize="words"
                style={styles.input}
              />
              <Input
                label="Número"
                labelStyle={styles.inputLabel}
                value={numero}
                onChangeText={setNumero}
                onFocus={manterCampoVisivel}
                placeholder="Número ou S/N"
                style={styles.input}
              />
              <Input
                label="Bairro"
                labelStyle={styles.inputLabel}
                value={bairro}
                onChangeText={setBairro}
                onFocus={manterCampoVisivel}
                placeholder="Digite seu bairro"
                autoCapitalize="words"
                style={styles.input}
              />
              <Input
                label="Cidade"
                labelStyle={styles.inputLabel}
                value={cidade}
                onChangeText={setCidade}
                onFocus={manterCampoVisivel}
                placeholder="Digite sua cidade"
                autoCapitalize="words"
                style={styles.input}
              />
              <Input
                label="Estado"
                labelStyle={styles.inputLabel}
                value={estado}
                onChangeText={(value) => setEstado(value.slice(0, 2).toUpperCase())}
                onFocus={manterCampoVisivel}
                placeholder="UF"
                autoCapitalize="characters"
                maxLength={2}
                style={styles.input}
              />

              {enderecoErro && cepNormalizado.length > 0 ? (
                <Text style={styles.addressError}>{enderecoErro}</Text>
              ) : null}

              <TouchableOpacity
                style={[styles.submitButton, enviando && styles.submitButtonDisabled]}
                onPress={() => void concluirCadastro()}
                disabled={enviando || consultandoCep}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                {enviando ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Concluir cadastro</Text>
                )}
              </TouchableOpacity>
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.white },
  keyboardAvoidingView: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: Colors.navy,
    fontSize: 22,
    fontWeight: "700",
    flexShrink: 1,
  },
  progressRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  progressSegment: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  progressSegmentActive: {
    backgroundColor: Colors.primary,
  },
  container: { padding: 20, paddingBottom: 44 },
  stepText: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 8,
  },
  title: {
    color: Colors.navy,
    fontSize: 26,
    fontWeight: "700",
    marginTop: 8,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
    marginBottom: 24,
  },
  feedbackContainer: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 20,
  },
  feedbackText: { color: Colors.textSecondary, fontSize: 13 },
  cepLoading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: -5,
    marginBottom: 18,
  },
  errorText: { color: Colors.error, fontSize: 13, lineHeight: 18, textAlign: "center" },
  addressError: {
    color: Colors.error,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: -4,
  },
  retryButton: {
    borderRadius: 12,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: { color: Colors.white, fontSize: 13, fontWeight: "700" },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  categoryButton: {
    flexGrow: 1,
    flexBasis: "31%",
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  categoryButtonSelected: {
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: Colors.skySoft,
  },
  categoryIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryIconCircleSelected: {
    backgroundColor: Colors.white,
  },
  categoryButtonText: {
    color: Colors.navy,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  descriptionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  fieldLabel: { color: Colors.ink, fontSize: 16, fontWeight: "600" },
  characterCount: { color: Colors.textSecondary, fontSize: 12 },
  descriptionInput: {
    minHeight: 170,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: 16,
    color: Colors.ink,
    fontSize: 16,
    lineHeight: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.ink,
  },
  input: {
    borderRadius: 16,
    minHeight: 54,
    paddingVertical: 16,
  },
  submitButton: {
    minHeight: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  submitButtonDisabled: { opacity: 0.65 },
  submitButtonText: { color: Colors.white, fontSize: 16, fontWeight: "700" },
});
