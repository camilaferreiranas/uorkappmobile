import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { ScreenContainer } from "../../components/ui/screen-container";
import { Colors, Radius } from "../../constants/theme";
import { solicitarRedefinicaoSenha } from "../../services/senhaService";

/** O servidor ignora pedidos repetidos para a mesma conta em menos de 1 minuto. */
const ESPERA_REENVIO_SEGUNDOS = 60;

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarEmail(email: string) {
  if (!email) return "Informe seu e-mail.";
  if (!emailRegex.test(email)) return "Digite um e-mail válido.";
  return "";
}

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [sent, setSent] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const emailNormalizado = email.trim();
  const emailError = validarEmail(emailNormalizado);

  function voltar() {
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.dismissTo("/login");
    }
  }

  async function handleSubmit() {
    if (submitting) return;
    setShowErrors(true);
    setSubmitError("");
    if (emailError) return;

    setSubmitting(true);
    try {
      await solicitarRedefinicaoSenha(emailNormalizado);
      setSent(true);
      setResendIn(ESPERA_REENVIO_SEGUNDOS);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Não foi possível enviar o e-mail. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer
      backgroundColor={Colors.white}
      contentContainerStyle={styles.content}
    >
      <TouchableOpacity
        style={styles.backButton}
        onPress={voltar}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
      >
        <MaterialIcons name="chevron-left" size={26} color={Colors.primary} />
      </TouchableOpacity>

      <View style={styles.iconCircle}>
        <MaterialIcons
          name={sent ? "mail-outline" : "lock-outline"}
          size={30}
          color={Colors.primary}
        />
      </View>

      <Text style={styles.title}>
        {sent ? "Verifique seu e-mail" : "Esqueceu a senha?"}
      </Text>
      <Text style={styles.subtitle}>
        {sent
          ? `Se houver uma conta com ${emailNormalizado}, você receberá as instruções para criar uma nova senha.`
          : "Informe seu e-mail. Enviaremos um link para você criar uma nova."}
      </Text>

      {sent ? (
        <>
          <Text style={styles.hintTitle}>Não recebeu o e-mail?</Text>
          <Text style={styles.hint}>
            Ele pode levar alguns minutos. Confira também a caixa de spam.
          </Text>

          {submitError ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {submitError}
            </Text>
          ) : null}

          {resendIn > 0 ? (
            <Text style={styles.countdown}>Reenviar e-mail em {resendIn}s</Text>
          ) : (
            <Button title="Reenviar e-mail" onPress={handleSubmit} loading={submitting} />
          )}
          <Button
            title="Usar outro e-mail"
            variant="secondary"
            onPress={() => {
              setSubmitError("");
              setSent(false);
            }}
            disabled={submitting}
            style={styles.secondaryButton}
          />
        </>
      ) : (
        <>
          <Input
            label="E-mail"
            labelStyle={styles.inputLabel}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="voce@email.com"
            error={showErrors ? emailError : ""}
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={handleSubmit}
            editable={!submitting}
            style={styles.input}
          />

          {submitError ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {submitError}
            </Text>
          ) : null}

          <Button
            title="Enviar link"
            onPress={handleSubmit}
            loading={submitting}
            style={styles.submitButton}
          />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 8,
    paddingHorizontal: 24,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  title: {
    color: Colors.navy,
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 40,
    marginTop: 24,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 17,
    lineHeight: 24,
    marginTop: 12,
    marginBottom: 24,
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
    borderRadius: Radius.pill,
    paddingVertical: 18,
    minHeight: 56,
  },
  secondaryButton: {
    marginTop: 12,
  },
  hintTitle: {
    color: Colors.ink,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  hint: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  countdown: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 44,
    textAlign: "center",
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    marginBottom: 8,
    textAlign: "center",
  },
});
