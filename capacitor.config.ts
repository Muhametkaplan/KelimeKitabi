import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kelimekitabi.app',
  appName: 'Kelime Kitabı',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F3F4F8',
  },
};

export default config;
