import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { AuthHeader } from "../../components/ui/auth-header";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { ScreenContainer } from "../../components/ui/screen-container";
import { SuccessMessage } from "../../components/ui/success-message";
import { Colors } from "../../constants/theme";
import { redefinirSenha } from "../../services/senhaService";

function validarSenha(senha: string) {
  if (!senha.trim()) return "Informe a nova senha.";
  if (senha.length < 8) return "A senha precisa ter ao menos 8 caracteres.";
  return "";
}

function validarConfirmacao(confirmacao: string, senha: string) {
  if (!confirmacao) return "Confirme a nova senha.";
  if (confirmacao !== senha) return "As senhas não coincidem.";
  return "";
}

/** Aberta pelo link do e-mail: uork://reset-password?token=... */
export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = (Array.isArray(params.token) ? params.token[0] : params.token) ?? "";

  // A key reinicia o formulário quando outro link é aberto com a tela já montada.
  return <ResetPasswordForm key={token} token={token} />;
}

function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);

  const passwordError = validarSenha(password);
  const confirmPasswordError = validarConfirmacao(confirmPassword, password);

  async function handleSubmit() {
    if (submitting) return;
    setShowErrors(true);
    setSubmitError("");
    if (passwordError || confirmPasswordError) return;

    setSubmitting(true);
    try {
      await redefinirSenha(token, password);
      setDone(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível redefinir a senha. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <ScreenContainer>
        <AuthHeader title="Senha redefinida" subtitle="Sua conta já está com a nova senha." />
        <Card>
          <SuccessMessage
            message="Pronto! Agora é só entrar com a nova senha."
            style={styles.success}
          />
          <Button
            title="Entrar"
            onPress={() => router.dismissTo("/login")}
            style={styles.actionButton}
          />
        </Card>
      </ScreenContainer>
    );
  }

  if (!token) {
    return (
      <ScreenContainer>
        <AuthHeader
          title="Não foi possível continuar"
          subtitle="Este link é inválido ou já expirou."
        />
        <Card>
          <Text style={styles.hint}>
            Por segurança, o link vale por 30 minutos e só pode ser usado uma vez.
          </Text>
          <Button
            title="Recuperar senha"
            onPress={() => router.replace("/forgot-password")}
            style={styles.actionButton}
          />
        </Card>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AuthHeader
        title="Criar nova senha"
        subtitle="Use pelo menos 8 caracteres."
      />

      <Card>
        <Input
          label="Nova senha"
          value={password}
          onChangeText={setPassword}
          placeholder="Digite a nova senha"
          passwordToggle
          autoCapitalize="none"
          autoComplete="new-password"
          autoCorrect={false}
          error={showErrors ? passwordError : ""}
          textContentType="newPassword"
          editable={!submitting}
        />

        <Input
          label="Confirmar nova senha"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Repita a nova senha"
          passwordToggle
          autoCapitalize="none"
          autoComplete="new-password"
          autoCorrect={false}
          error={showErrors ? confirmPasswordError : ""}
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          editable={!submitting}
        />

        {submitError ? (
          <Text style={styles.errorText} accessibilityRole="alert">
            {submitError}
          </Text>
        ) : null}

        <Button
          title="Redefinir senha"
          onPress={handleSubmit}
          loading={submitting}
          style={styles.submitButton}
        />

        <TouchableOpacity
          onPress={() =>
            submitError ? router.replace("/forgot-password") : router.dismissTo("/login")
          }
          style={styles.link}
          accessibilityRole="link"
        >
          <Text style={styles.linkText}>
            {submitError ? "Receber um novo e-mail" : "Voltar ao login"}
          </Text>
        </TouchableOpacity>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  submitButton: {
    marginTop: 8,
  },
  actionButton: {
    marginTop: 16,
  },
  success: {
    marginTop: 0,
  },
  hint: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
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
