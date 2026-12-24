import { MaterialIcons } from "@expo/vector-icons";
import { type Href, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryCard } from "../../../components/ui/category-card";
import { ProfessionalCard } from "../../../components/ui/professional-card";
import { ProfileAvatar } from "../../../components/ui/profile-avatar";
import { SectionHeader } from "../../../components/ui/section-header";
import { Colors } from "../../../constants/theme";
import { useAuth } from "../../../contexts/auth-context";
import { useNotifications } from "../../../contexts/notification-context";

import {
  buscarPrestadoresPorTermo,
  buscarPrestadoresProximos,
  type Prestador,
} from "../../../services/prestadorService";


const categories = [
  { id: 1, title: "Eletrônica", icon: "flash" },
  { id: 2, title: "Beleza", icon: "face-woman" },
  { id: 3, title: "Serviços gerais", icon: "toolbox-outline" },
  { id: 4, title: "Pintura", icon: "palette" },
  { id: 5, title: "Mecânico", icon: "car-wrench" },
  { id: 6, title: "Elétrica", icon: "power-plug" },
  { id: 7, title: "Jardinagem", icon: "tree-outline" },
  { id: 8, title: "Reparo", icon: "hammer" },
  { id: 9, title: "Eventos", icon: "calendar-month" },
  { id: 10, title: "Saúde", icon: "heart-pulse" },
  { id: 11, title: "Mobilidade", icon: "car-side" },
  { id: 12, title: "Aulas e reforço", icon: "book-open-variant" },
];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, localizacaoAutorizada } = useAuth();
  const { notificacoesCliente, naoLidasCliente } = useNotifications();
  const [professionals, setProfessionals] = useState<Prestador[]>([]);
  const [loadingProfessionals, setLoadingProfessionals] = useState(true);
  const [refreshingProfessionals, setRefreshingProfessionals] = useState(false);
  const [professionalsError, setProfessionalsError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const usuarioAtualizadoComLocalizacao = useRef<string | null>(null);
  const searchQueryRef = useRef("");
  const professionalsRequestId = useRef(0);
  const termoBusca = searchQuery.trim();
  const usandoProximidade = professionals.some(
    (professional) => professional.distanciaKm !== null
  );
  const ultimaNotificacao = notificacoesCliente.find((notificacao) => !notificacao.lida) ?? null;


  const carregarProfissionais = useCallback(async (
    atualizando = false,
    termo = searchQueryRef.current.trim()
  ) => {
    const requestId = ++professionalsRequestId.current;
    try {
      if (atualizando) setRefreshingProfessionals(true);
      else setLoadingProfessionals(true);
      setProfessionalsError("");
      const resultado = termo
        ? (await buscarPrestadoresPorTermo(termo, 0, 30)).content
        : await buscarPrestadoresProximos();
      if (requestId === professionalsRequestId.current) {
        setProfessionals(resultado);
      }
    } catch (error) {
      if (requestId === professionalsRequestId.current) {
        setProfessionals([]);
        setProfessionalsError(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar os profissionais."
        );
      }
    } finally {
      if (requestId === professionalsRequestId.current) {
        setRefreshingProfessionals(false);
        setLoadingProfessionals(false);
      }
    }
  }, []);

  useEffect(() => {
    const delay = termoBusca ? 350 : 0;
    const timer = setTimeout(() => {
      void carregarProfissionais(false, termoBusca);
    }, delay);

    return () => clearTimeout(timer);
  }, [carregarProfissionais, termoBusca]);

  useEffect(() => {
    if (!user?.id || localizacaoAutorizada !== true) return;

    const usuarioId = String(user.id);
    if (usuarioAtualizadoComLocalizacao.current === usuarioId) return;

    usuarioAtualizadoComLocalizacao.current = usuarioId;
    void carregarProfissionais(false, searchQueryRef.current.trim());
  }, [carregarProfissionais, localizacaoAutorizada, user?.id]);

  
  return (
    <SafeAreaView style={styles.safeArea} edges={["left", "right", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshingProfessionals}
            onRefresh={() => void carregarProfissionais(true)}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <View style={styles.headerText}>


            <Text style={styles.welcome}>Olá, {user?.nome ?? "Usuário"}!</Text>

            <Text style={styles.subtitle}>
              Encontre o profissional ideal para você
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={() => router.push("/client-notifications" as Href)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Notificações: ${naoLidasCliente} não lidas`}
            >
              <MaterialIcons name="notifications-none" size={23} color="#fff" />
              {naoLidasCliente > 0 ? (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {naoLidasCliente > 99 ? "99+" : naoLidasCliente}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.avatar}
              onPress={() => router.push("/(tabs)/perfil")}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Abrir perfil"
            >
              <ProfileAvatar
                imageUrl={user?.fotoPerfilUrl}
                initials={user?.nome?.substring(0, 2).toUpperCase() ?? "US"}
                size={42}
                backgroundColor="transparent"
              />
            </TouchableOpacity>
          </View>
        </View>

        {ultimaNotificacao ? (
          <TouchableOpacity
            style={styles.notificationCard}
            onPress={() => router.push("/client-notifications" as Href)}
            activeOpacity={0.8}
          >
            <View style={styles.notificationCardIcon}>
              <MaterialIcons name="check-circle-outline" size={22} color={Colors.primary} />
            </View>
            <View style={styles.notificationCardContent}>
              <Text style={styles.notificationCardTitle}>{ultimaNotificacao.titulo}</Text>
              <Text style={styles.notificationCardMessage} numberOfLines={2}>
                {ultimaNotificacao.mensagem}
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.primary} />
          </TouchableOpacity>
        ) : null}

        {/* Toggle Cliente/Profissional */}
        <View style={styles.switchRow}>
          <TouchableOpacity style={[styles.switchButton, styles.switchButtonActive]}>
            <Text style={[styles.switchLabel, styles.switchLabelActive]}>Cliente</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.switchButton}
            onPress={() => router.push("/professional-home")}
          >
            <Text style={styles.switchLabel}>Profissional</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchCard}>
          <MaterialIcons name="search" size={22} color={Colors.gray} />
          <TextInput
            placeholder="Buscar profissionais, serviços..."
            placeholderTextColor={Colors.gray}
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={(value) => {
              searchQueryRef.current = value;
              setSearchQuery(value);
            }}
            returnKeyType="search"
            accessibilityLabel="Buscar profissionais e serviços"
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                searchQueryRef.current = "";
                setSearchQuery("");
              }}
              style={styles.clearSearchButton}
              accessibilityRole="button"
              accessibilityLabel="Limpar busca"
            >
              <MaterialIcons name="close" size={19} color={Colors.gray} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Categories */}
        {!termoBusca ? (
          <>
            <SectionHeader title="Categorias" style={styles.sectionHeader} />
            <View style={styles.categoriesGrid}>
              {categories.map((category) => (
                <CategoryCard
                  key={category.title}
                  title={category.title}
                  icon={category.icon}
                  onPress={() =>
                    router.push({
                      pathname: "/category-providers",
                      params: {
                        category: category.title,
                        categoriaId: String(category.id),
                      },
                    })
                  }
                />
              ))}
            </View>
          </>
        ) : null}

        {/* Professionals */}
        <SectionHeader
          title={
            termoBusca
              ? `Resultados para “${termoBusca}”`
              : usandoProximidade
                ? "Profissionais próximos"
                : "Profissionais disponíveis"
          }
          subtitle={termoBusca ? undefined : "Ver todos"}
          onSubtitlePress={
            termoBusca
              ? undefined
              : () => router.push("/nearby-professionals" as Href)
          }
          style={styles.sectionHeader}
        />
        <View style={styles.professionalsContainer}>
          {loadingProfessionals ? (
            <ActivityIndicator color={Colors.primary} />
          ) : professionalsError ? (
            <Text style={styles.professionalsMessage}>{professionalsError}</Text>
          ) : professionals.length === 0 ? (
            <Text style={styles.professionalsMessage}>
              {termoBusca
                ? `Nenhum profissional encontrado para “${termoBusca}”.`
                : "Nenhum profissional disponível no momento."}
            </Text>
          ) : professionals.map((professional) => (
            <ProfessionalCard
              key={professional.id}
              name={professional.nome}
              role={professional.categorias.join(", ") || "Prestador de serviço"}
              rating={professional.mediaAvaliacoes ?? 0}
              distance={professional.distanciaKm !== null ? `${professional.distanciaKm.toFixed(1)} km` : "Distância indisponível"}
              initials={professional.nome?.substring(0, 2).toUpperCase() || "US"}
              imageUrl={professional.fotoPerfilUrl}
              buttonTitle="Contratar"
              onPress={() =>
                router.push({
                  pathname: "/profile",
                  params: { id: professional.id.toString() },
                })
              }
            />
          ))}
        </View>
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingBottom: 24,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  headerText: {
    flex: 1,
    marginRight: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Colors.error,
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationBadgeText: {
    color: Colors.white,
    fontSize: 9,
    fontWeight: "700",
  },
  welcome: {
    color: Colors.white,
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  subtitle: {
    color: Colors.primaryLight,
    fontSize: 13,
    lineHeight: 18,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.25)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationCard: {
    marginHorizontal: 22,
    marginTop: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  notificationCardIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationCardContent: {
    flex: 1,
  },
  notificationCardTitle: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  notificationCardMessage: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  switchRow: {
    flexDirection: "row",
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 4,
    marginHorizontal: 22,
    marginTop: 18,
    shadowColor: Colors.black,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  switchButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  switchButtonActive: {
    backgroundColor: Colors.primary,
  },
  switchLabel: {
    color: Colors.gray,
    fontWeight: "700",
    fontSize: 15,
  },
  switchLabelActive: {
    color: Colors.white,
  },
  searchCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 22,
    marginTop: 16,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: Colors.black,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.black,
  },
  clearSearchButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    marginHorizontal: 22,
    marginTop: 28,
    marginBottom: 16,
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 22,
    gap: 12,
  },
  professionalsContainer: {
    paddingHorizontal: 22,
    gap: 14,
    marginTop: 4,
  },
  professionalsMessage: {
    color: Colors.gray,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    paddingVertical: 16,
  },
});
