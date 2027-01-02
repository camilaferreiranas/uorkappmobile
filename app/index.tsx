import { MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "../constants/theme";
import { useAuth } from "../contexts/auth-context";

const LOGO = require("../assets/images/uork-app-icon.png");

interface CardProps {
  variant: "primary" | "sky";
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  title: string;
  description: string;
  onPress: () => void;
}

function ChoiceCard({ variant, icon, title, description, onPress }: CardProps) {
  const isPrimary = variant === "primary";

  return (
    <TouchableOpacity
      style={[styles.card, isPrimary ? styles.cardPrimary : styles.cardSky]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
    >
      <View style={styles.cardIconCircle}>
        <MaterialIcons
          name={icon}
          size={26}
          color={isPrimary ? Colors.primary : Colors.navy}
        />
      </View>
      <View style={styles.cardTexto}>
        <Text
          style={[styles.cardTitulo, !isPrimary && styles.cardTituloSky]}
        >
          {title}
        </Text>
        <Text
          style={[styles.cardDescricao, !isPrimary && styles.cardDescricaoSky]}
        >
          {description}
        </Text>
      </View>
      <MaterialIcons
        name="chevron-right"
        size={26}
        color={isPrimary ? Colors.white : Colors.navy}
      />
    </TouchableOpacity>
  );
}

export default function SplashScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const { user, loading } = useAuth();

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 900,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  // Redireciona só quando esta tela está visível: ela fica montada por baixo
  // das telas de signup/login e não pode interceptar o fluxo delas.
  useFocusEffect(
    useCallback(() => {
      if (!loading && user) {
        router.replace("/home");
      }
    }, [loading, router, user])
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <View style={styles.logoRow}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={styles.wordmark}>uork</Text>
        </View>

        <Text style={styles.title}>
          Quem precisa encontra.{"\n"}Quem faz conquista.
        </Text>

        <Text style={styles.subtitle}>
          Profissionais de Salvador para resolver o que você precisa, perto de
          casa.
        </Text>

        <View style={styles.cards}>
          <ChoiceCard
            variant="primary"
            icon="search"
            title="Preciso de um serviço"
            description="Encontre alguém por perto"
            onPress={() =>
              router.push({ pathname: "/signup", params: { escolha: "contratar" } })
            }
          />
          <ChoiceCard
            variant="sky"
            icon="work"
            title="Quero oferecer serviços"
            description="Receba pedidos de clientes"
            onPress={() =>
              router.push({ pathname: "/signup", params: { escolha: "trabalhar" } })
            }
          />
        </View>
      </Animated.View>

      {!loading && !user ? (
        <TouchableOpacity
          style={[styles.loginLink, { paddingBottom: Math.max(insets.bottom + 16, 32) }]}
          onPress={() => router.replace("/login")}
          activeOpacity={0.7}
          accessibilityRole="link"
        >
          <Text style={styles.loginLinkText}>Já tenho conta</Text>
        </TouchableOpacity>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
    paddingHorizontal: 24,
  },
  content: {
    flex: 1,
    paddingTop: 16,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 48,
    height: 48,
  },
  wordmark: {
    color: Colors.navy,
    fontSize: 34,
    fontWeight: "600",
    letterSpacing: -0.5,
  },
  title: {
    marginTop: 56,
    color: Colors.navy,
    fontSize: 38,
    lineHeight: 46,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 20,
    color: Colors.textSecondary,
    fontSize: 19,
    lineHeight: 28,
  },
  cards: {
    marginTop: 40,
    gap: 16,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  cardPrimary: {
    backgroundColor: Colors.primary,
  },
  cardSky: {
    backgroundColor: Colors.sky,
  },
  cardIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTexto: {
    flex: 1,
  },
  cardTitulo: {
    color: Colors.white,
    fontSize: 20,
    fontWeight: "700",
  },
  cardTituloSky: {
    color: Colors.navy,
  },
  cardDescricao: {
    color: Colors.white,
    fontSize: 16,
    marginTop: 4,
  },
  cardDescricaoSky: {
    color: Colors.navy,
  },
  loginLink: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 16,
  },
  loginLinkText: {
    color: Colors.primary,
    fontSize: 18,
    fontWeight: "700",
  },
});
