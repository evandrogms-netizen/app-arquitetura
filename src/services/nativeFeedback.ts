import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/**
 * Vibração tátil bem leve no aplicativo Android (ex.: encaixe de parede ou medalha).
 * No navegador comum, não faz nada e não gera erros.
 */
export async function triggerLightImpact(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Aparelho pode estar com vibração desativada.
  }
}
