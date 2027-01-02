import { MaterialIcons } from "@expo/vector-icons";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "../../constants/theme";

const LOGO = require("../../assets/images/uork-app-icon.png");

interface AuthHeroProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}

/**
 * Cabeçalho das telas de autenticação: bloco azul-ceu com cantos inferiores
 * arredondados, botao de volta, marca da Uork, titulo e subtitulo (mockups).
 */
export function AuthHero({ title, subtitle, onBack }: AuthHeroProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <View style={styles.topRow}>
        {onBack ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <MaterialIcons name="chevron-left" size={28} color={Colors.navy} />
          </TouchableOpacity>
        ) : null}
        <View style={styles.topSpacer} />
        <Image source={LOGO} style={styles.logo} resizeMode="contain" />
      </View>

      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.sky,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  topSpacer: {
    flex: 1,
  },
  logo: {
    width: 48,
    height: 48,
  },
  title: {
    color: Colors.navy,
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 40,
  },
  subtitle: {
    color: Colors.navy,
    fontSize: 17,
    lineHeight: 24,
    marginTop: 10,
  },
});
