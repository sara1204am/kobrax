import type * as Notifications from 'expo-notifications';

/**
 * Cómo se muestra un aviso con la app abierta. Los dos indicadores de visibilidad (`shouldShowBanner`, `shouldShowList`)
 * van siempre juntos: no hay forma de mostrar uno y ocultar el otro por descuido (privacidad en teléfono compartido).
 * No se usa `shouldShowAlert` (obsoleto).
 */
export function displayBehavior(show: boolean): Notifications.NotificationBehavior {
  return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: false, shouldSetBadge: false };
}
