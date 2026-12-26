import { MaterialIcons } from "@expo/vector-icons";
import { Href, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../components/ui/button";
import { ProfileScreenHeader } from "../components/ui/profile-screen-header";
import { Colors, ProfessionalColors } from "../constants/theme";
import {
  buscarCategorias,
  type Categoria,
} from "../services/categoriaService";
import {
  atualizarPerfilPrestador,
  buscarMeuPerfilPrestador,
} from "../services/prestadorService";

const MAX_DESCRIPTION_LENGTH = 500;

export default function EditProfessionalProfileScreen() {
  const router = useRouter();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [descricao, setDescricao] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const carregarPerfil = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      const [categoriasDisponiveis, perfil] = await Promise.all([
        buscarCategorias(),
        buscarMeuPerfilPrestador(),
      ]);
      const categoriasOrdenadas = [...categoriasDisponiveis].sort((a, b) =>
        a.nome.localeCompare(b.nome, "pt-BR")
      );
      const categoriaAtual = categoriasOrdenadas.find((categoria) =>
        perfil.categorias.includes(categoria.nome)
      );

      setCategorias(categoriasOrdenadas);
      setCategoriaId(categoriaAtual?.id ?? null);
      setDescricao(perfil.descricao ?? "");
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar o perfil profissional."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregarPerfil();
  }, [carregarPerfil]);

  const formError = useMemo(() => {
    if (categoriaId === null) return "Selecione sua categoria profissional.";
    if (!descricao.trim()) return "Informe uma descrição profissional.";
    return "";
  }, [categoriaId, descricao]);

  async function handleSave() {
    if (formError || categoriaId === null) return;

    setSaving(true);
    setSubmitError("");

    try {
      await atualizarPerfilPrestador({
        descricao: descricao.trim(),
        categoriasIds: [categoriaId],
      });
      Alert.alert(
        "Perfil profissional atualizado",
        "Sua categoria e sua apresentação foram salvas."
      );
      router.back();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o perfil profissional."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["left", "right", "bottom"]}>
      <ProfileScreenHeader title="Perfil profissional" variant="professional" />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileTabs}>
          <TouchableOpacity
            style={styles.profileTab}
            onPress={() =>
              router.replace({
                pathname: "/edit-profile",
                params: { variant: "professional" },
              } as Href)
            }
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityState={{ selected: false }}
            accessibilityLabel="Editar dados pessoais"
          >
            <Text style={styles.profileTabText}>Pessoal</Text>
          </TouchableOpacity>
          <View style={[styles.profileTab, styles.profileTabActive]}>
            <Text style={styles.profileTabTextActive}>Profissional</Text>
          </View>
        </View>

        <Text style={styles.intro}>
          Essas informações ajudam os clientes a entender quais serviços você oferece.
        </Text>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={ProfessionalColors.primary} />
            <Text style={styles.stateText}>Carregando perfil profissional...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.stateCard}>
            <MaterialIcons name="error-outline" size={34} color={Colors.error} />
            <Text style={styles.errorText}>{loadError}</Text>
            <Button
              title="Tentar novamente"
              onPress={() => void carregarPerfil()}
              style={styles.retryButton}
            />
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Categoria profissional</Text>
              <Text style={styles.helperText}>
                Escolha o principal tipo de serviço que você oferece.
              </Text>

              <View style={styles.categoriesGrid}>
                {categorias.map((categoria) => {
                  const selecionada = categoria.id === categoriaId;
                  return (
                    <TouchableOpacity
                      key={categoria.id}
                      style={[
                        styles.categoryOption,
                        selecionada && styles.categoryOptionSelected,
                      ]}
                      onPress={() => {
                        setCategoriaId(categoria.id);
                        setSubmitError("");
                      }}
                      activeOpacity={0.75}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: selecionada }}
                    >
                      <MaterialIcons
                        name={selecionada ? "check-circle" : "radio-button-unchecked"}
                        size={19}
                        color={
                          selecionada ? Colors.white : ProfessionalColors.primary
                        }
                      />
                      <Text
                        style={[
                          styles.categoryOptionText,
                          selecionada && styles.categoryOptionTextSelected,
                        ]}
                        numberOfLines={2}
                      >
                        {categoria.nome}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.descriptionHeader}>
                <Text style={styles.sectionTitle}>Sobre o profissional</Text>
                <Text style={styles.characterCount}>
                  {descricao.length}/{MAX_DESCRIPTION_LENGTH}
                </Text>
              </View>
              <Text style={styles.helperText}>
                Conte sobre sua experiência, especialidades e forma de trabalho.
              </Text>
              <TextInput
                style={styles.descriptionInput}
                value={descricao}
                onChangeText={(value) => {
                  setDescricao(value);
                  setSubmitError("");
                }}
                placeholder="Ex.: Trabalho com instalações e reparos há 5 anos..."
                placeholderTextColor={Colors.gray}
                maxLength={MAX_DESCRIPTION_LENGTH}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
                accessibilityLabel="Sobre o profissional"
              />
            </View>

            {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
            {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}

            <Button
              title="Salvar perfil profissional"
              onPress={() => void handleSave()}
              loading={saving}
              disabled={!!formError}
              style={[
                styles.saveButton,
                {
                  backgroundColor: formError
                    ? ProfessionalColors.primaryLight
                    : ProfessionalColors.primary,
                },
              ]}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 20,
    paddingBottom: 48,
  },
  profileTabs: {
    flexDirection: "row",
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 4,
    marginBottom: 22,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  profileTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  profileTabActive: {
    backgroundColor: ProfessionalColors.primary,
  },
  profileTabText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  profileTabTextActive: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: "800",
  },
  intro: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 18,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  stateCard: {
    minHeight: 220,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  stateText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  helperText: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
    marginBottom: 14,
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  categoryOption: {
    width: "48%",
    minHeight: 50,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  categoryOptionSelected: {
    backgroundColor: ProfessionalColors.primary,
    borderColor: ProfessionalColors.primary,
  },
  categoryOptionText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  categoryOptionTextSelected: {
    color: Colors.white,
  },
  descriptionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  characterCount: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  descriptionInput: {
    minHeight: 132,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginBottom: 12,
  },
  retryButton: {
    maxWidth: 220,
    backgroundColor: ProfessionalColors.primary,
  },
  saveButton: {
    marginTop: 2,
  },
});
