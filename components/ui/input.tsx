import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors, Radius, Spacing } from '../../constants/theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  focusColor?: string;
  /** Mostra o ícone de olho para exibir ou ocultar a senha. */
  passwordToggle?: boolean;
  /** Estilo extra aplicado ao rótulo (label). */
  labelStyle?: TextStyle;
}

export function Input({
  label,
  error,
  focusColor = Colors.primary,
  style,
  onFocus,
  onBlur,
  passwordToggle = false,
  labelStyle,
  secureTextEntry,
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  return (
    <View style={styles.container}>
      {label && <Text style={[styles.label, labelStyle]}>{label}</Text>}
      <View>
        <TextInput
          style={[
            styles.input,
            passwordToggle && styles.inputWithToggle,
            focused && [styles.inputFocused, { borderColor: focusColor }],
            error ? styles.inputError : null,
            style,
          ]}
          placeholderTextColor={Colors.textSecondary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          secureTextEntry={passwordToggle ? !passwordVisible : secureTextEntry}
          {...props}
        />
        {passwordToggle ? (
          <TouchableOpacity
            onPress={() => setPasswordVisible((visible) => !visible)}
            style={styles.passwordToggle}
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}
          >
            <MaterialIcons
              name={passwordVisible ? 'visibility-off' : 'visibility'}
              size={22}
              color={Colors.textSecondary}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.space5,
    width: '100%',
  },
  label: {
    color: Colors.ink,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: Spacing.space2,
  },
  input: {
    backgroundColor: Colors.white,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.space4,
    paddingVertical: 14,
    minHeight: 44,
    color: Colors.ink,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inputWithToggle: {
    paddingRight: 48,
  },
  passwordToggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputFocused: {
    borderColor: Colors.primary,
  },
  inputError: {
    borderColor: Colors.error,
  },
  errorText: {
    marginTop: 6,
    color: Colors.error,
    fontSize: 13,
  },
});
