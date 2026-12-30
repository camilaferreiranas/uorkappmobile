import { MaterialIcons } from "@expo/vector-icons";
import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors } from "../../../constants/theme";
import { ProfileAvatar } from "../../../components/ui/profile-avatar";
import { DeleteAccountModal } from "../../../components/ui/delete-account-modal";
import { useAuth } from "../../../contexts/auth-context";
import { getInitials } from "../../../utils/get-initials";

const menuItems = [
  { icon: "history", label: "Serviços contratados" },
  { icon: "assignment", label: "Solicitações publicadas" },
  { icon: "edit", label: "Editar perfil" },
  { icon: "location-on", label: "Meu endereço" },
  { icon: "my-location", label: "Ativar localização" },
  { icon: "notifications", label: "Notificações" },
  // { icon: "payment", label: "Formas de pagamento" },
  { icon: "help-outline", label: "Ajuda e suporte" },
  { icon: "logout", label: "Sair da conta" },
  { icon: "delete-outline", label: "Excluir minha conta" },
];

export default function PerfilScreen() {
  const router = useRouter();
  const { user, logout, autorizarLocalizacao } = useAuth();
  const [exclusaoAberta, setExclusaoAberta] = useState(false);

  async function handleMenuPress(label: string) {
    if (label === "Excluir minha conta") {
      setExclusaoAberta(true);
      return;
    }

    if (label === "Solicitações publicadas") {
      router.push("/my-demands" as Href);
      return;
    }

    if (label === "Editar perfil") {
      router.push("/edit-profile");
      return;
    }

    if (label === "Meu endereço") {
      router.push("/address");
      return;
    }

    if (label === "Ativar localização") {
      const resultado = await autorizarLocalizacao();
      if (resultado === "concedida") {
        Alert.alert(
          "Localização ativada",
          "Agora você poderá encontrar profissionais e demandas próximos."
        );
      } else if (resultado === "negada") {
        Alert.alert(
          "Localização não autorizada",
          "Você poderá tentar novamente por este botão quando quiser."
        );
      }
      return;
    }

    if (label === "Notificações") {
      router.push("/client-notifications");
      return;
    }

    if (label === "Serviços contratados") {
      router.push("/client-history");
      return;
    }

    if (label === "Sair da conta") {
      await logout();
      router.replace("/login");
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ProfileAvatar
            imageUrl={user?.fotoPerfilUrl}
            initials={getInitials(user?.nome, user?.sobrenome)}
            size={80}
            backgroundColor="rgba(255,255,255,0.25)"
            borderColor="rgba(255,255,255,0.6)"
            borderWidth={3}
            style={styles.avatar}
          />
          <Text style={styles.name}>
            {user ? `${user.nome} ${user.sobrenome}` : "Visitante"}
          </Text>
          <Text style={styles.email}>{user?.email ?? ""}</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{user?.totalServicosFinalizados ?? 0}</Text>
            <Text style={styles.statLabel}>Serviços</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {(user?.mediaAvaliacoesCliente ?? 0).toFixed(1)}
            </Text>
            <Text style={styles.statLabel}>Avaliação</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          {menuItems.map((item, index) => {
            const destructive = item.label === "Sair da conta" || item.label === "Excluir minha conta";
            return (
            <TouchableOpacity
              key={item.label}
              style={[styles.menuItem, index < menuItems.length - 1 && styles.menuItemBorder]}
              onPress={() => handleMenuPress(item.label)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.menuIconWrapper}>
                <MaterialIcons
                  name={item.icon as any}
                  size={20}
                  color={destructive ? Colors.error : Colors.primary}
                />
              </View>
              <Text style={[styles.menuLabel, destructive && styles.menuLabelDanger]}>
                {item.label}
              </Text>
              {item.label !== "Sair da conta" && (
                <MaterialIcons name="chevron-right" size={20} color={Colors.textSecondary} />
              )}
            </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
      <DeleteAccountModal
        visible={exclusaoAberta}
        escopo="CLIENTE"
        onClose={() => setExclusaoAberta(false)}
        onDeleted={() => {
          setExclusaoAberta(false);
          void logout({ localOnly: true }).then(() => router.replace("/login"));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    paddingBottom: 110,
  },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: 44,
    paddingBottom: 36,
    alignItems: "center",
  },
  avatar: {
    marginBottom: 14,
  },
  name: {
    color: Colors.white,
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  email: {
    color: Colors.primaryLight,
    fontSize: 13,
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 20,
    padding: 20,
    shadowColor: Colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    marginBottom: 20,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    color: Colors.black,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.border,
    marginVertical: 4,
  },
  menuCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: Colors.ink,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 18,
    gap: 14,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  menuIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: Colors.black,
  },
  menuLabelDanger: {
    color: Colors.error,
  },
});
