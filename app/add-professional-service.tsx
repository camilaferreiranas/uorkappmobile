import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { ProfileScreenHeader } from "../components/ui/profile-screen-header";
import { Colors, ProfessionalColors } from "../constants/theme";
import { adicionarServicoPrestador } from "../services/prestadorService";

const MAX_TITLE_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 300;

function parseServiceValue(value: string): number | null {
  const input = value.trim();
  if (!input) return null;

  const normalized = input.includes(",")
    ? input.replace(/\./g, "").replace(",", ".")
    : input;

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 99999999.99
    ? parsed
    : null;
}

export default function AddProfessionalServiceScreen() {
  const router = useRouter();
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const tituloError = useMemo(
    () => (!titulo.trim() ? "Informe o título do serviço." : ""),
    [titulo]
  );
  const descricaoError = useMemo(
    () => (!descricao.trim() ? "Informe uma descrição do serviço." : ""),
    [descricao]
  );
  const valorNumerico = useMemo(() => parseServiceValue(valor), [valor]);
  const valorError = useMemo(() => {
    if (!valor.trim()) return "Informe o valor cobrado pelo serviço.";
    return valorNumerico === null
      ? "Informe um valor válido, maior que zero e com até duas casas decimais."
      : "";
  }, [valor, valorNumerico]);
  const formError = tituloError || descricaoError || valorError;

  async function handleSave() {
    setSubmitted(true);
    setSubmitError("");
    if (formError) return;

    setSaving(true);
    try {
      await adicionarServicoPrestador({
        titulo,
        descricao,
        valor: valorNumerico!,
      });
      Alert.alert(
        "Serviço adicionado",
        "O serviço já está disponível no seu perfil."
      );
      router.back();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível adicionar o serviço."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["left", "right", "bottom"]}>
      <ProfileScreenHeader title="Adicionar serviço" variant="professional" />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>
          Informe o serviço que você oferece para exibi-lo no seu perfil.
        </Text>

        <View style={styles.card}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Título</Text>
            <Text style={styles.characterCount}>
              {titulo.length}/{MAX_TITLE_LENGTH}
            </Text>
          </View>
          <Input
            value={titulo}
            onChangeText={(value) => {
              setTitulo(value);
              setSubmitError("");
            }}
            focusColor={ProfessionalColors.primary}
            placeholder="Ex.: Instalação de ventilador"
            maxLength={MAX_TITLE_LENGTH}
            autoCapitalize="sentences"
            returnKeyType="next"
            error={submitted ? tituloError : undefined}
            accessibilityLabel="Título do serviço"
          />

          <View style={styles.labelRow}>
            <Text style={styles.label}>Descrição breve</Text>
            <Text style={styles.characterCount}>
              {descricao.length}/{MAX_DESCRIPTION_LENGTH}
            </Text>
          </View>
          <TextInput
            style={[
              styles.descriptionInput,
              submitted && descricaoError ? styles.inputError : null,
            ]}
            value={descricao}
            onChangeText={(value) => {
              setDescricao(value);
              setSubmitError("");
            }}
            placeholder="Explique de forma simples o que está incluído no serviço."
            placeholderTextColor={Colors.textSecondary}
            maxLength={MAX_DESCRIPTION_LENGTH}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            accessibilityLabel="Descrição breve do serviço"
          />
          {submitted && descricaoError ? (
            <Text style={styles.fieldError}>{descricaoError}</Text>
          ) : null}

          <Input
            label="Valor cobrado pelo serviço"
            value={valor}
            onChangeText={(value) => {
              setValor(value.replace(/[^\d.,]/g, ""));
              setSubmitError("");
            }}
            focusColor={ProfessionalColors.primary}
            placeholder="R$ 0,00"
            keyboardType="decimal-pad"
            maxLength={13}
            error={submitted ? valorError : undefined}
            accessibilityLabel="Valor cobrado pelo serviço"
          />

          {submitError ? <Text style={styles.submitError}>{submitError}</Text> : null}

          <Button
            title="Adicionar serviço"
            onPress={() => void handleSave()}
            loading={saving}
            style={styles.saveButton}
          />
        </View>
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
  intro: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 18,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  label: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  characterCount: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  descriptionInput: {
    minHeight: 124,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: Colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
  inputError: {
    borderColor: Colors.error,
  },
  fieldError: {
    color: Colors.error,
    fontSize: 13,
    marginTop: 6,
  },
  submitError: {
    color: Colors.error,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 16,
  },
  saveButton: {
    backgroundColor: ProfessionalColors.primary,
    marginTop: 22,
  },
});
