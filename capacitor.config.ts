import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ir.noorcompanion.app',
  appName: 'وقت سحر',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: '#071A16',
      showSpinner: false,
    },
  },
};

export default config;
