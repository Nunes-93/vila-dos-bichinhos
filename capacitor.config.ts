import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.viladasmoedinhas.app',
  appName: 'Vila dos Bichinhos',
  webDir: 'dist',
  android: {
    // Tudo é local (arquivo único); nada é carregado da internet.
    allowMixedContent: false,
  },
};

export default config;
