import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { AuthHeader } from "../../components/ui/auth-header";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { ScreenContainer } from "../../components/ui/screen-container";
import { Colors } from "../../constants/theme";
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
    <ScreenContainer>
      <AuthHeader
        title={sent ? "Verifique seu e-mail" : "Esqueceu sua senha?"}
        subtitle={
          sent
            ? `Se houver uma conta com ${emailNormalizado}, você receberá as instruções para criar uma nova senha.`
            : "Digite o e-mail da sua conta e enviaremos as instruções para criar uma nova senha."
        }
      />

      <Card>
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
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="email@teste.com"
              error={showErrors ? emailError : ""}
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={handleSubmit}
              editable={!submitting}
            />

            {submitError ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {submitError}
              </Text>
            ) : null}

            <Button
              title="Continuar"
              onPress={handleSubmit}
              loading={submitting}
              style={styles.submitButton}
            />
          </>
        )}

        <TouchableOpacity
          onPress={() => router.dismissTo("/login")}
          style={styles.link}
          accessibilityRole="link"
        >
          <Text style={styles.linkText}>Voltar ao login</Text>
        </TouchableOpacity>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  submitButton: {
    marginTop: 8,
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
  link: {
    marginTop: 8,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  linkText: {
    color: Colors.primary,
    fontWeight: "700",
  },
});
