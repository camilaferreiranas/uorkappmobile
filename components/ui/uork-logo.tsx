import { View, type ViewStyle } from "react-native";
import { Colors } from "../../constants/theme";

interface UorkLogoProps {
  /** Largura do "U" em pixels. */
  size?: number;
  color?: string;
  dotColor?: string;
  style?: ViewStyle;
}

/**
 * Marca da Uork (U + ponto) recriada com Views,
 * já que o repositório não possui o logo em SVG/PNG com fundo transparente.
 */
export function UorkLogo({
  size = 36,
  color = Colors.navy,
  dotColor = Colors.primary,
  style,
}: UorkLogoProps) {
  const stroke = size * 0.21;

  return (
    <View style={[{ width: size, height: size * 1.2 }, style]}>
      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: size,
          height: size * 0.92,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderTopWidth: 0,
          borderRadius: size * 0.46,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          width: size * 0.26,
          height: size * 0.26,
          borderRadius: size * 0.13,
          backgroundColor: dotColor,
        }}
      />
    </View>
  );
}
