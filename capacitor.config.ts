import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.yuebi.kuibu',
  appName: '跬步',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0f172a',
  },
}

export default config
