import { MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ProfessionalColors as Colors } from "../../constants/theme";
import { ProfessionalNavBar } from "../../components/ui/professional-nav-bar";
import { ProfileAvatar } from "../../components/ui/profile-avatar";
import { DeleteAccountModal } from "../../components/ui/delete-account-modal";
import { getInitials } from "../../utils/get-initials";
import {
  buscarMeuPerfilPrestador,
  excluirServicoPrestador,
  type PerfilPrestador,
  type ServicoPrestador,
} from "../../services/prestadorService";
import { useAuth } from "../../contexts/auth-context";
import { useNotifications } from "../../contexts/notification-context";

function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

function formatServiceValue(value: number) {
  if (value === 0) return "A combinar";

  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatPhone(phone: string | null) {
  if (!phone) return "Telefone não informado";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

function formatLocation(profile: PerfilPrestador) {
  const cityState = [profile.cidade, profile.estado].filter(Boolean).join(" - ");
  return [profile.bairro, cityState].filter(Boolean).join(", ") || "Localização não informada";
}

const menuItems = [
  { icon: "edit", label: "Editar perfil" },
  { icon: "my-location", label: "Ativar localização" },
  { icon: "add-circle-outline", label: "Adicionar serviço" },
  { icon: "badge", label: "Certificações" },
  { icon: "notifications", label: "Notificações" },
  { icon: "help-outline", label: "Ajuda e suporte" },
  { icon: "logout", label: "Sair da conta" },
  { icon: "delete-outline", label: "Excluir perfil profissional" },
];

export default function ProfessionalProfileScreen() {
  const router = useRouter();
  const { autorizarLocalizacao, logout } = useAuth();
  const { sincronizarPrestador } = useNotifications();
  const [profile, setProfile] = useState<PerfilPrestador | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingServiceId, setDeletingServiceId] = useState<number | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<ServicoPrestador | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [serviceLimitVisible, setServiceLimitVisible] = useState(false);
  const [serviceMenu, setServiceMenu] = useState<ServicoPrestador | null>(null);
  const [exclusaoAberta, setExclusaoAberta] = useState(false);

  const carregarPerfil = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setProfile(await buscarMeuPerfilPrestador());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar o perfil profissional."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void carregarPerfil();
    }, [carregarPerfil])
  );

  async function executarLogout() {
    try {
      await logout();
      router.replace("/login");
    } catch {
      Alert.alert(
        "Não foi possível sair",
        "Tente novamente em alguns instantes."
      );
    }
  }

  function handleDeleteService(service: ServicoPrestador) {
    if (!service.personalizado || !service.id) return;

    setDeleteError("");
    setServiceToDelete(service);
  }

  function handleEditService() {
    const service = serviceMenu;
    if (!service?.id) return;

    setServiceMenu(null);
    router.push({
      pathname: "/add-professional-service",
      params: {
        serviceId: String(service.id),
        titulo: service.titulo,
        descricao: service.descricao,
        valor: String(service.valorMedio),
      },
    });
  }

  function handleDeleteServiceFromMenu() {
    const service = serviceMenu;
    if (!service) return;

    setServiceMenu(null);
    handleDeleteService(service);
  }

  function closeDeleteModal() {
    if (deletingServiceId !== null) return;
    setDeleteError("");
    setServiceToDelete(null);
  }

  async function confirmDeleteService() {
    const service = serviceToDelete;
    const serviceId = service?.id;
    if (!service || !serviceId) return;

    try {
      setDeletingServiceId(serviceId);
      setDeleteError("");
      await excluirServicoPrestador(serviceId);
      setProfile((current) =>
        current
          ? {
              ...current,
              servicos: current.servicos.filter((item) => item.id !== serviceId),
            }
          : current
      );
      setServiceToDelete(null);
      Alert.alert("Serviço excluído", "O serviço foi removido do seu perfil.");
    } catch (errorDeletingService) {
      setDeleteError(
        errorDeletingService instanceof Error
          ? errorDeletingService.message
          : "Não foi possível excluir o serviço. Tente novamente."
      );
    } finally {
      setDeletingServiceId(null);
    }
  }

  async function handleMenuPress(label: string) {
    if (label === "Excluir perfil profissional") {
      setExclusaoAberta(true);
      return;
    }

    if (label === "Editar perfil") {
      router.push({
        pathname: "/edit-profile",
        params: { variant: "professional" },
      });
      return;
    }

    if (label === "Ativar localização") {
      const resultado = await autorizarLocalizacao();
      if (resultado === "concedida") {
        Alert.alert(
          "Localização ativada",
          "Agora você poderá visualizar demandas próximas e aparecer para clientes da região."
        );
      } else if (resultado === "negada") {
        Alert.alert(
          "Localização não autorizada",
          "Você poderá tentar novamente por este botão quando quiser."
        );
      }
      return;
    }

    if (label === "Adicionar serviço") {
      if (profile && profile.servicos.length >= 3) {
        setServiceLimitVisible(true);
        return;
      }
      router.push("/add-professional-service");
      return;
    }

    if (label === "Notificações") {
      router.push("/professional-notifications");
      return;
    }

    if (label === "Sair da conta") {
      await executarLogout();
      return;
    }
  }

  if (loading && !profile) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.stateText}>Carregando perfil profissional...</Text>
        </View>
        <ProfessionalNavBar active="perfil" />
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color={Colors.error} />
          <Text style={styles.errorText}>
            {error || "Não foi possível carregar o perfil profissional."}
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => void carregarPerfil()}>
            <Text style={styles.retryText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
        <ProfessionalNavBar active="perfil" />
      </SafeAreaView>
    );
  }

  const nameParts = profile.nome.trim().split(/\s+/);
  const initials = getInitials(
    nameParts[0],
    nameParts.length > 1 ? nameParts[nameParts.length - 1] : undefined
  );
  const specialty = profile.categorias.join(", ") || "Prestador de serviço";

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ProfileAvatar
            imageUrl={profile.fotoPerfilUrl}
            initials={initials}
            size={80}
            backgroundColor="rgba(255,255,255,0.2)"
            borderColor="rgba(255,255,255,0.5)"
            borderWidth={3}
            style={styles.avatar}
          />
          <Text style={styles.name}>{profile.nome}</Text>
          <Text style={styles.specialty}>{specialty}</Text>
          <View style={styles.locationRow}>
            <MaterialIcons name="location-on" size={14} color={Colors.primaryLight} />
            <Text style={styles.location}>{formatLocation(profile)}</Text>
          </View>
          <View style={styles.memberBadge}>
            <MaterialIcons name="verified" size={14} color={Colors.warning} />
            <Text style={styles.memberText}>Membro desde {profile.dataCriacao}</Text>
          </View>
        </View>

        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <View style={styles.statIconRow}>
              <MaterialIcons name="star" size={16} color={Colors.warning} />
              <Text style={styles.statValue}>{(profile.notaMedia ?? 0).toFixed(1)}</Text>
            </View>
            <Text style={styles.statLabel}>{profile.totalAvaliacoes ?? 0} avaliações</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {(profile.percentualConclusao ?? 0).toFixed(0)}%
            </Text>
            <Text style={styles.statLabel}>Conclusão</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{formatCurrency(profile.totalGanho ?? 0)}</Text>
            <Text style={styles.statLabel}>Total ganho</Text>
          </View>
        </View>

        <View style={styles.aboutCard}>
          <Text style={styles.sectionTitle}>Sobre o profissional</Text>
          <Text
            style={[
              styles.aboutText,
              !profile.descricao?.trim() && styles.aboutTextEmpty,
            ]}
          >
            {profile.descricao?.trim() || "Nenhuma descrição profissional informada."}
          </Text>
        </View>

        <View style={styles.contactCard}>
          <Text style={styles.sectionTitle}>Contato</Text>
          <View style={styles.contactItem}>
            <MaterialIcons name="phone" size={18} color={Colors.primary} />
            <Text style={styles.contactText}>{formatPhone(profile.telefone)}</Text>
          </View>
          <View style={styles.contactItem}>
            <MaterialIcons name="email" size={18} color={Colors.primary} />
            <Text style={styles.contactText}>{profile.email}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitleStandalone}>Serviços oferecidos</Text>

        {profile.servicos.length === 0 ? (
          <View style={styles.emptyServicesCard}>
            <Text style={styles.stateText}>Nenhum serviço cadastrado.</Text>
          </View>
        ) : profile.servicos.map((service, index) => (
          <View
            key={service.id ?? `${service.titulo}-${index}`}
            style={styles.serviceCard}
          >
            <View style={styles.serviceInfo}>
              <Text style={styles.serviceTitle}>{service.titulo}</Text>
              <Text style={styles.serviceSubtitle}>{service.descricao}</Text>
            </View>
            <View style={styles.serviceRight}>
              <View
                style={
                  service.valorMedio === 0
                    ? styles.negotiableServiceBadge
                    : undefined
                }
              >
                <Text
                  style={[
                    styles.serviceValue,
                    service.valorMedio === 0 && styles.negotiableServiceText,
                  ]}
                >
                  {formatServiceValue(service.valorMedio)}
                </Text>
              </View>
              {service.personalizado && service.id ? (
                <TouchableOpacity
                  style={styles.serviceOptionsButton}
                  onPress={() => setServiceMenu(service)}
                  disabled={deletingServiceId === service.id}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Opções do serviço ${service.titulo}`}
                >
                  <MaterialIcons
                    name="more-vert"
                    size={22}
                    color={Colors.primary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ))}

        <View style={styles.menuCard}>
          {menuItems.map((item, index) => {
            const destructive = item.label === "Sair da conta" || item.label === "Excluir perfil profissional";
            return (
            <TouchableOpacity
              key={item.label}
              style={[styles.menuItem, index < menuItems.length - 1 && styles.menuItemBorder]}
              onPress={() => void handleMenuPress(item.label)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.menuIconWrapper}>
                <MaterialIcons
                  name={item.icon as any}
                  size={18}
                  color={destructive ? Colors.error : Colors.primary}
                />
              </View>
              <Text
                style={[
                  styles.menuLabel,
                  destructive && styles.menuLabelDanger,
                ]}
              >
                {item.label}
              </Text>
              {item.label !== "Sair da conta" ? (
                <MaterialIcons name="chevron-right" size={20} color={Colors.textSecondary} />
              ) : null}
            </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <DeleteAccountModal
        visible={exclusaoAberta}
        escopo="PRESTADOR"
        primary={Colors.primary}
        onClose={() => setExclusaoAberta(false)}
        onDeleted={() => {
          setExclusaoAberta(false);
          void sincronizarPrestador().catch(() => undefined);
          router.dismissTo("/(tabs)/home");
        }}
      />

      <Modal
        visible={serviceMenu !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setServiceMenu(null)}
      >
        <Pressable
          style={styles.serviceActionOverlay}
          onPress={() => setServiceMenu(null)}
        >
          <View
            style={styles.serviceActionSheet}
            onStartShouldSetResponder={() => true}
            accessibilityViewIsModal
            accessibilityLabel="Opções do serviço"
          >
            <Text style={styles.serviceActionTitle} numberOfLines={1}>
              {serviceMenu?.titulo}
            </Text>
            <TouchableOpacity
              style={styles.serviceActionButton}
              onPress={handleEditService}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <MaterialIcons name="edit" size={21} color={Colors.primary} />
              <Text style={styles.serviceActionText}>Editar serviço</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.serviceActionButton}
              onPress={handleDeleteServiceFromMenu}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <MaterialIcons name="delete-outline" size={21} color={Colors.error} />
              <Text style={styles.serviceActionDangerText}>Excluir serviço</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.serviceActionCancel}
              onPress={() => setServiceMenu(null)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text style={styles.serviceActionCancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={serviceToDelete !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDeleteModal}
      >
        <View style={styles.modalOverlay}>
          <View
            style={styles.deleteModal}
            accessibilityViewIsModal
            accessibilityLabel="Confirmar exclusão do serviço"
          >
            <View style={styles.deleteModalIcon}>
              <MaterialIcons name="delete-outline" size={24} color={Colors.error} />
            </View>
            <Text style={styles.deleteModalTitle}>Excluir serviço?</Text>
            <Text style={styles.deleteModalText}>
              {serviceToDelete
                ? `“${serviceToDelete.titulo}” será removido do seu perfil.`
                : "Este serviço será removido do seu perfil."}
            </Text>

            {deleteError ? (
              <Text style={styles.deleteModalError}>{deleteError}</Text>
            ) : null}

            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={styles.cancelDeleteButton}
                onPress={closeDeleteModal}
                disabled={deletingServiceId !== null}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                <Text style={styles.cancelDeleteButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmDeleteButton}
                onPress={() => void confirmDeleteService()}
                disabled={deletingServiceId !== null}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                {deletingServiceId !== null ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Text style={styles.confirmDeleteButtonText}>Excluir</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={serviceLimitVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setServiceLimitVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={styles.deleteModal}
            accessibilityViewIsModal
            accessibilityLabel="Limite de serviços atingido"
          >
            <View style={[styles.deleteModalIcon, styles.limitModalIcon]}>
              <MaterialIcons
                name="info-outline"
                size={25}
                color={Colors.primary}
              />
            </View>
            <Text style={styles.deleteModalTitle}>Limite de serviços atingido</Text>
            <Text style={styles.deleteModalText}>
              Você já cadastrou 3 serviços. Exclua um serviço existente para
              adicionar outro.
            </Text>
            <TouchableOpacity
              style={styles.limitModalButton}
              onPress={() => setServiceLimitVisible(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
            >
              <Text style={styles.limitModalButtonText}>Entendi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ProfessionalNavBar active="perfil" />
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
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 30,
    paddingBottom: 90,
  },
  stateText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  retryText: { color: Colors.white, fontWeight: "700" },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: 30,
    paddingBottom: 30,
    alignItems: "center",
  },
  avatar: {
    marginBottom: 12,
  },
  name: {
    color: Colors.white,
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  specialty: {
    color: Colors.primaryLight,
    fontSize: 14,
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 10,
  },
  location: {
    color: Colors.primaryLight,
    fontSize: 13,
  },
  memberBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  memberText: {
    color: Colors.primaryLight,
    fontSize: 12,
    fontWeight: "600",
  },
  statsCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    marginBottom: 18,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.background,
    marginVertical: 4,
  },
  aboutCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  aboutText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  aboutTextEmpty: {
    fontStyle: "italic",
  },
  contactCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111",
    marginBottom: 12,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  contactText: {
    fontSize: 14,
    color: "#333",
  },
  sectionTitleStandalone: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111",
    marginHorizontal: 20,
    marginBottom: 12,
  },
  serviceCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  emptyServicesCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
  },
  serviceInfo: {
    flex: 1,
  },
  serviceTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111",
    marginBottom: 3,
  },
  serviceSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  serviceRight: {
    alignItems: "flex-end",
    alignSelf: "flex-start",
    marginLeft: 12,
    gap: 6,
  },
  serviceValue: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  negotiableServiceBadge: {
    backgroundColor: "#E8F4FB",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  negotiableServiceText: {
    color: "#0C4A6E",
    fontSize: 13,
  },
  serviceOptionsButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  serviceActionOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    justifyContent: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 64,
  },
  serviceActionSheet: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
  },
  serviceActionTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: "800",
    paddingHorizontal: 4,
    paddingBottom: 12,
  },
  serviceActionButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 4,
  },
  serviceActionText: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  serviceActionDangerText: {
    color: Colors.error,
    fontSize: 15,
    fontWeight: "700",
  },
  serviceActionCancel: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  serviceActionCancelText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.56)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  deleteModal: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
  },
  deleteModalIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  limitModalIcon: {
    backgroundColor: Colors.primaryLight,
  },
  deleteModalTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
  },
  deleteModalText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  deleteModalError: {
    color: Colors.error,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 12,
  },
  deleteModalActions: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 22,
  },
  cancelDeleteButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelDeleteButtonText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  confirmDeleteButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: Colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmDeleteButtonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: "800",
  },
  limitModalButton: {
    width: "100%",
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  limitModalButtonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: "800",
  },
  menuCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  menuIconWrapper: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#111",
  },
  menuLabelDanger: {
    color: Colors.error,
  },
});
