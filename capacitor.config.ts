import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tracolab.arquitetura',
  appName: 'TraçoLab',
  webDir: 'dist',
  backgroundColor: '#F7F4ED',
  android: {
    backgroundColor: '#F7F4ED',
    allowMixedContent: false,
  },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
      statsUrl: '',
    },
  },
};

export default config;
