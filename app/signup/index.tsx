import { MaterialIcons } from "@expo/vector-icons";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Linking,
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
import { createUser } from "../../services/userService";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PRIVACY_POLICY_URL = "https://appuorkweb.vercel.app/";

type EscolhaInicial = "contratar" | "trabalhar";

interface OpcaoCardProps {
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}

function OpcaoCard({ icon, title, description, selected, onPress }: OpcaoCardProps) {
  return (
    <TouchableOpacity
      style={[styles.opcao, selected && styles.opcaoSelected]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <View style={styles.opcaoIcone}>
        <MaterialIcons name={icon} size={24} color={Colors.primary} />
      </View>
      <View style={styles.opcaoTexto}>
        <Text style={styles.opcaoTitulo}>{title}</Text>
        <Text style={styles.opcaoDescricao}>{description}</Text>
      </View>
      {selected ? (
        <MaterialIcons name="check-circle" size={22} color={Colors.primary} />
      ) : null}
    </TouchableOpacity>
  );
}

export default function SignupScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { escolha: escolhaParam } = useLocalSearchParams<{ escolha?: string }>();
  const [escolha, setEscolha] = useState<EscolhaInicial>(
    escolhaParam === "trabalhar" ? "trabalhar" : "contratar"
  );
  const [nome, setNome] = useState("");
  const [sobrenome, setSobrenome] = useState("");
  const [documento, setDocumento] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Cadastro com Google temporariamente desativado.

  const nomeError = useMemo(() => {
    if (!nome.trim()) return "Informe o nome.";
    return "";
  }, [nome]);

  const sobrenomeError = useMemo(() => {
    if (!sobrenome.trim()) return "Informe o sobrenome.";
    return "";
  }, [sobrenome]);

  const documentoError = useMemo(() => {
    if (!documento.trim()) return "Informe o documento.";
    return "";
  }, [documento]);

  const emailError = useMemo(() => {
    if (!email.trim()) return "Informe o e-mail.";
    if (!emailRegex.test(email))
      return "Digite um e-mail válido, ex: email@teste.com.";
    return "";
  }, [email]);

  const passwordError = useMemo(() => {
    if (!password) return "Informe a senha.";
    if (password.length < 8)
      return "A senha precisa ter ao menos 8 caracteres.";
    return "";
  }, [password]);

  const confirmPasswordError = useMemo(() => {
    if (!confirmPassword) return "Confirme a senha.";
    if (confirmPassword !== password) return "As senhas não coincidem.";
    return "";
  }, [confirmPassword, password]);

  const isFormValid =
    !nomeError &&
    !sobrenomeError &&
    !documentoError &&
    !emailError &&
    !passwordError &&
    !confirmPasswordError &&
    termsAccepted;

  const handleSignup = async () => {
    if (!termsAccepted) {
      setSubmitError("Aceite os Termos de Serviço para criar sua conta.");
      return;
    }

    setSubmitError("");
    setLoading(true);
    let contaCriada = false;

    try {
      const emailNormalizado = email.trim();
      await createUser({
        nome: nome.trim(),
        sobrenome: sobrenome.trim(),
        email: emailNormalizado,
        senha: password,
        documento: documento.trim(),
        tipoPessoa: "CPF",
      });
      contaCriada = true;

      await login(emailNormalizado, password);
      const destino: Href =
        escolha === "trabalhar"
          ? "/professional-registration"
          : "/home";
      router.replace(destino);
    } catch (error) {
      const message =
        contaCriada
          ? "Conta criada, mas não foi possível iniciar a sessão. Entre com seu e-mail e senha."
          : error instanceof Error
          ? error.message
          : "Erro ao criar conta. Tente novamente.";
      setSubmitError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPrivacyPolicy = async () => {
    try {
      await Linking.openURL(PRIVACY_POLICY_URL);
    } catch {
      setSubmitError("Não foi possível abrir a Política de Privacidade.");
    }
  };

  function voltar() {
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHero
          title="Crie sua conta"
          subtitle="Para contratar e para trabalhar."
          onBack={voltar}
        />

        <View style={styles.content}>
          <Text style={styles.sectionTitle}>Como você quer começar?</Text>

          <OpcaoCard
            icon="search"
            title="Contratar"
            description="Encontrar alguém para um serviço"
            selected={escolha === "contratar"}
            onPress={() => setEscolha("contratar")}
          />
          <OpcaoCard
            icon="work"
            title="Trabalhar"
            description="Receber pedidos de clientes"
            selected={escolha === "trabalhar"}
            onPress={() => setEscolha("trabalhar")}
          />

          <View style={styles.campos}>
            <Input
              label="Nome"
              labelStyle={styles.inputLabel}
              value={nome}
              onChangeText={setNome}
              placeholder="Marina Lopes"
              returnKeyType="next"
              autoCapitalize="words"
              error={nomeError}
              style={styles.input}
            />

            <Input
              label="Sobrenome"
              labelStyle={styles.inputLabel}
              value={sobrenome}
              onChangeText={setSobrenome}
              placeholder="Seu sobrenome"
              returnKeyType="next"
              autoCapitalize="words"
              error={sobrenomeError}
              style={styles.input}
            />

            <Input
              label="Documento"
              labelStyle={styles.inputLabel}
              value={documento}
              onChangeText={setDocumento}
              placeholder="CPF ou CNPJ"
              returnKeyType="next"
              autoCapitalize="none"
              error={documentoError}
              style={styles.input}
            />

            <Input
              label="E-mail"
              labelStyle={styles.inputLabel}
              value={email}
              onChangeText={setEmail}
              placeholder="voce@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              error={emailError}
              style={styles.input}
            />

            <Input
              label="Senha"
              labelStyle={styles.inputLabel}
              value={password}
              onChangeText={setPassword}
              placeholder="Mínimo de 8 caracteres"
              secureTextEntry
              textContentType="newPassword"
              error={passwordError}
              style={styles.input}
            />

            <Input
              label="Confirmação de senha"
              labelStyle={styles.inputLabel}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repita sua senha"
              secureTextEntry
              textContentType="password"
              error={confirmPasswordError}
              style={styles.input}
            />

            <View style={styles.termsContainer}>
              <TouchableOpacity
                style={styles.checkboxTouchTarget}
                onPress={() => setTermsAccepted((accepted) => !accepted)}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: termsAccepted }}
                accessibilityLabel="Aceitar os Termos de Serviço"
                hitSlop={8}
              >
                <View
                  style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}
                >
                  {termsAccepted ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
              </TouchableOpacity>
              <Text style={styles.termsText}>
                Li e aceito os Termos de Serviço. Consulte a{" "}
                <Text
                  style={styles.termsTextStrong}
                  onPress={handleOpenPrivacyPolicy}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir Política de Privacidade"
                >
                  Política de Privacidade
                </Text>
                .
              </Text>
            </View>

            <Text style={styles.helperText}>
              Pedimos seu CPF ou CNPJ só quando você publicar um pedido ou enviar
              um orçamento.
            </Text>

            {submitError ? (
              <Text style={styles.errorText}>{submitError}</Text>
            ) : null}

            <Button
              title="Criar conta"
              onPress={handleSignup}
              disabled={!isFormValid || loading}
              loading={loading}
              style={styles.submitButton}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 48,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 28,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.ink,
    marginBottom: 14,
  },
  opcao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    backgroundColor: Colors.white,
  },
  opcaoSelected: {
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: Colors.skySoft,
  },
  opcaoIcone: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  opcaoTexto: {
    flex: 1,
  },
  opcaoTitulo: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.navy,
  },
  opcaoDescricao: {
    fontSize: 15,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  campos: {
    marginTop: 12,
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
  termsContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
    marginBottom: 16,
  },
  checkboxTouchTarget: {
    alignItems: "center",
    justifyContent: "center",
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.white,
  },
  checkboxChecked: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  checkmark: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 17,
  },
  termsText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  termsTextStrong: {
    color: Colors.primary,
    fontWeight: "700",
  },
  helperText: {
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    marginBottom: 12,
    textAlign: "center",
  },
  submitButton: {
    borderRadius: Radius.pill,
    paddingVertical: 18,
    minHeight: 56,
  },
});
