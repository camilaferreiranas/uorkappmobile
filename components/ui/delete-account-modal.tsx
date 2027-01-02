import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Colors, Radius, Spacing, Typography } from "../../constants/theme";
import { ExclusaoContaBloqueada, solicitarExclusaoConta, type EscopoExclusaoConta } from "../../services/userService";

interface Props {
  visible: boolean;
  escopo: EscopoExclusaoConta;
  onClose: () => void;
  onDeleted: () => void;
  primary?: string;
}

type Step = "checking" | "blocked" | "confirm" | "unavailable";

export function DeleteAccountModal({ visible, escopo, onClose, onDeleted, primary = Colors.primary }: Props) {
  const apenasPrestador = escopo === "PRESTADOR";
  const [step, setStep] = useState<Step>("checking");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setStep("checking");
    setSenha("");
    setErro("");
    void solicitarExclusaoConta(escopo).then(
      () => { if (active) setStep("confirm"); },
      (error) => { if (active) setStep(error instanceof ExclusaoContaBloqueada ? "blocked" : "unavailable"); },
    );
    return () => { active = false; };
  }, [escopo, visible]);

  function close() {
    if (submittingRef.current) return;
    setSenha("");
    setStep("checking");
    Keyboard.dismiss();
    onClose();
  }

  async function confirm() {
    if (!senha.trim() || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setErro("");
    Keyboard.dismiss();
    try {
      await solicitarExclusaoConta(escopo, senha);
    } catch (error) {
      if (error instanceof ExclusaoContaBloqueada) {
        setSenha("");
        setStep("blocked");
      } else {
        setErro(error instanceof Error ? error.message : "Não foi possível excluir a conta agora.");
      }
      return;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
    setSenha("");
    onDeleted();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled" bounces={false}>
          <View style={styles.card} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={styles.title}>
              {step === "blocked"
                ? (apenasPrestador ? "Perfil profissional não excluído" : "Conta não excluída")
                : (apenasPrestador ? "Excluir perfil profissional" : "Excluir minha conta")}
            </Text>
            {step === "checking" && <ActivityIndicator color={primary} accessibilityLabel="Verificando sua conta" />}
            {step === "blocked" && (
              <Text accessibilityRole="alert" style={styles.body}>
                {apenasPrestador
                  ? "Você tem um serviço como prestador em andamento ou aguardando confirmação. Finalize o serviço antes de tentar excluir seu perfil profissional."
                  : "Você tem um serviço em andamento ou aguardando confirmação. Finalize o serviço ou confirme a conclusão antes de tentar excluir a conta novamente."}
              </Text>
            )}
            {step === "unavailable" && (
              <Text accessibilityRole="alert" style={styles.body}>
                Não foi possível verificar sua conta agora. Feche o aviso e tente novamente.
              </Text>
            )}
            {step === "confirm" && (
              <>
                <Text style={styles.body}>
                  {apenasPrestador
                    ? "Só seu perfil profissional será excluído. Você continua com acesso à sua conta de cliente. Digite sua senha para confirmar."
                    : "Sua conta de cliente e seu perfil profissional, se houver, serão excluídos. Você perderá o acesso aos dois. Digite sua senha para confirmar."}
                </Text>
                <TextInput
                  accessibilityLabel="Senha atual"
                  placeholder="Senha atual"
                  placeholderTextColor={Colors.textSecondary}
                  style={styles.input}
                  value={senha}
                  onChangeText={(text) => { setSenha(text); setErro(""); }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  maxLength={255}
                  editable={!submitting}
                />
                {erro !== "" && <Text accessibilityRole="alert" style={styles.error}>{erro}</Text>}
                <Pressable accessibilityRole="button" disabled={submitting || !senha.trim()}
                  accessibilityState={{ busy: submitting, disabled: submitting || !senha.trim() }}
                  onPress={() => void confirm()}
                  style={[styles.button, styles.destructive, (submitting || !senha.trim()) && styles.disabled]}>
                  {submitting
                    ? <ActivityIndicator accessibilityLabel="Excluindo a conta" color={Colors.white} />
                    : <Text style={styles.destructiveText}>{apenasPrestador ? "Excluir perfil" : "Excluir conta"}</Text>}
                </Pressable>
              </>
            )}
            <Pressable accessibilityRole="button" disabled={submitting} onPress={close} style={[styles.button, styles.secondary]}>
              <Text style={[styles.buttonText, { color: primary }]}>{step === "blocked" ? "Entendi" : "Cancelar"}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(15,23,42,0.55)" },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: Spacing.space5 },
  card: { width: "100%", maxWidth: 420, backgroundColor: Colors.white, borderRadius: Radius.lg, padding: Spacing.space5, gap: Spacing.space3 },
  title: { ...Typography.h3, color: Colors.ink },
  body: { ...Typography.body, color: Colors.textSecondary },
  input: { ...Typography.body, minHeight: 48, paddingHorizontal: Spacing.space3, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, color: Colors.ink },
  error: { ...Typography.small, color: "#B91C1C" },
  button: { minHeight: 48, justifyContent: "center", alignItems: "center", borderRadius: Radius.md },
  destructive: { backgroundColor: "#B91C1C" },
  destructiveText: { ...Typography.button, color: Colors.white },
  buttonText: { ...Typography.button },
  disabled: { opacity: 0.5 },
  secondary: { backgroundColor: Colors.background },
});
