import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AuthHero } from "../../components/ui/auth-hero";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Colors, Radius } from "../../constants/theme";
import { useAuth } from "../../contexts/auth-context";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const router = useRouter();
  const { login, user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Login com Google temporariamente desativado.

  // Só redireciona quando o login está visível (evita interceptar telas
  // abertas por cima dele, como o cadastro de prestador).
  useFocusEffect(
    useCallback(() => {
      if (!loading && user) {
        router.replace("/home");
      }
    }, [loading, router, user])
  );

  const emailError = useMemo(() => {
    if (!email.trim()) return "Informe o e-mail.";
    if (!emailRegex.test(email)) return "Digite um e-mail válido.";
    return "";
  }, [email]);

  const passwordError = useMemo(() => {
    if (!password) return "Informe a senha.";
    if (password.length < 8)
      return "A senha precisa ter ao menos 8 caracteres.";
    return "";
  }, [password]);

  const isFormValid = !emailError && !passwordError;

  function voltar() {
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  async function handleLogin() {
    setSubmitError("");
    setSubmitting(true);
    try {
      await login(email, password);
      router.replace("/home");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao entrar. Tente novamente.";
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AuthHero
            title="Que bom te ver de novo"
            subtitle="Entre para acompanhar seus pedidos."
            onBack={voltar}
          />

          <View style={styles.content}>
            <Input
              label="E-mail"
              labelStyle={styles.inputLabel}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="voce@email.com"
              error={emailError}
              textContentType="emailAddress"
              style={styles.input}
            />

            <Input
              label="Senha"
              labelStyle={styles.inputLabel}
              value={password}
              onChangeText={setPassword}
              placeholder="Sua senha"
              secureTextEntry
              error={passwordError}
              textContentType="password"
              style={styles.input}
            />

            {submitError ? (
              <Text style={styles.errorText}>{submitError}</Text>
            ) : null}

            <TouchableOpacity
              onPress={() => router.push("/forgot-password")}
              style={styles.forgotLink}
              accessibilityRole="link"
            >
              <Text style={styles.forgotText}>Esqueci minha senha</Text>
            </TouchableOpacity>

            <Button
              title="Entrar"
              onPress={handleLogin}
              disabled={!isFormValid || submitting}
              loading={submitting}
              style={styles.submitButton}
            />

            <Text style={styles.footerText}>
              Ainda não tem conta?{" "}
              <Text
                style={styles.footerLink}
                onPress={() => router.push("/signup")}
                accessibilityRole="link"
              >
                Criar conta
              </Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  keyboard: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 48,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 28,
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
  errorText: {
    color: Colors.error,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 8,
    textAlign: "center",
  },
  forgotLink: {
    alignSelf: "flex-end",
    paddingVertical: 4,
    marginTop: -6,
    marginBottom: 14,
  },
  forgotText: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  submitButton: {
    borderRadius: Radius.pill,
    paddingVertical: 18,
    minHeight: 56,
  },
  footerText: {
    marginTop: 24,
    textAlign: "center",
    fontSize: 16,
    color: Colors.textSecondary,
  },
  footerLink: {
    color: Colors.primary,
    fontWeight: "700",
  },
});
