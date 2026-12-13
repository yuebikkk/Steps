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
  ios: {
    // 安全区已在 CSS 里用 env(safe-area-inset-*) 自行处理，关掉系统自动内缩避免双重留白
    contentInset: 'never',
    backgroundColor: '#0f172a',
    scrollEnabled: true,
  },
}

export default config
