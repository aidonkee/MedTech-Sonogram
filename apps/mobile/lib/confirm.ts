import { Alert, Platform } from 'react-native';

/** Системное подтверждение; в веб-демо — window.confirm, потому что Alert с кнопками там не работает. */
export function confirm(title: string, message: string, action: string, onOk: () => void) {
  if (Platform.OS === 'web') return window.confirm(`${title}\n${message}`) && onOk();
  Alert.alert(title, message, [{ text: 'Отмена', style: 'cancel' }, { text: action, style: 'destructive', onPress: onOk }]);
}

export const notify = (title: string, message = '') => (Platform.OS === 'web' ? window.alert(`${title}\n${message}`) : Alert.alert(title, message));
