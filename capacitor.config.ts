import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nihongoduo.app',
  appName: '日语每日记',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
