# 跬步 · Steps

把大目标拆成每天能打卡的一小步。跬步是一款运行在 Android 上的学习计划打卡应用：用任意 AI 生成一份计划 JSON，导入后即可每日打卡、按月历追踪、做阶段验收与间隔复习。

> 「不积跬步，无以至千里。」

## 功能

- **多计划并存**：同时导入多份计划，各自打卡、各自进度，可随时显示 / 隐藏。
- **今日**：所有显示中计划的当天任务汇总在一页，勾完必做项即可打卡。
- **计划（月历）**：按月查看每天安排；阶段可折叠、点击跳转；欠账的日子点进去补卡。
- **题单**：按题单与状态筛选，手动标 AC 或跳过，不会的题一键加进错题本。
- **模板复习**：标记「学会」后按 +2 / +7 / +14 / +28 天自动排复习，随时可撤销学会。
- **进度**：统计、阶段进度、错题本一览；备份 / 恢复、外观主题、计划管理都在「设置」。
- **计划导入**：把内置的《格式说明》发给任意 AI，生成符合 `kuibu-plan v1` 的 JSON 文件，导入即用。
- **新手教程**：首启动引导——欢迎介绍、引导生成并导入计划、再逐个介绍功能。
- **打卡体验**：吉祥物「小步」动画、打卡庆祝、深浅色主题、每日本地提醒。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 容器 | [Capacitor](https://capacitorjs.com/) 8（Android / iOS） |
| 前端 | React 18 + TypeScript 5.9 + Vite 8 |
| 样式 | Tailwind CSS 4 |
| 状态 | zustand 5（`persist` 持久化到 localStorage） |
| 图标 | lucide-react |
| 测试 | vitest + jsdom |

Android：`minSdk 24`、`compileSdk / targetSdk 36`，构建需 JDK 21。

## 本地开发

```bash
npm install
npm run dev        # 启动 Vite 开发服务器
npm run typecheck  # 仅类型检查
npm test           # 运行测试（vitest run）
npm run build      # 类型检查 + 打包 Web 产物到 dist/
```

## 打包 Android APK

`npm run apk` 会依次执行：Web 构建 → `cap sync android` → Gradle `assembleRelease` → 校验签名 → 复制稳定副本到 `D:\Android\kuibu-<版本>-release.apk`。

```bash
npm run apk          # release 包
npm run apk:debug    # debug 包
```

构建前置条件（均不随仓库分发，需自行准备）：

- Android SDK 与 build-tools、JDK 21；
- 签名配置 `android/keystore.properties` 与对应的 `.jks` 密钥库。

> 签名密钥（`*.jks`、`android/keystore.properties`、`android/local.properties`）已在 `.gitignore` 中排除，请勿提交。升级安装时必须沿用同一把签名钥匙，否则会因签名不一致而无法覆盖安装、丢失本地打卡数据。

## 打包 iOS

iOS 工程在 `ios/`（Capacitor 8 + Swift Package Manager）。**编译必须在 macOS + Xcode 上进行**，Windows 只能生成工程、无法构建。图标由 `npm run icons` 一并产出 iOS 版（`ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`，满幅方形，圆角交给系统裁切）。

云端构建走 GitHub Actions（[`.github/workflows/build-ios.yml`](.github/workflows/build-ios.yml)，`macos-14` runner），push `v*` tag 或手动触发：

- **未配签名 Secrets**：产出模拟器构建（artifact `kuibu-ios-simulator`），仅用于验证能正常编译，**不能装到真机**。
- **配了签名 Secrets**：archive 并导出 `.ipa`（artifact `kuibu-ios-ipa`），可走 ad-hoc / TestFlight 安装到真机。

真机分发需要 Apple Developer 账号（$99/年），并配置以下 Secrets：

| Secret | 说明 |
| --- | --- |
| `IOS_CERTIFICATE_BASE64` | 发布证书 `.p12` 的 base64 |
| `IOS_CERTIFICATE_PASSWORD` | `.p12` 的口令 |
| `IOS_PROVISION_PROFILE_BASE64` | 描述文件 `.mobileprovision` 的 base64 |
| `IOS_TEAM_ID` | Apple 开发者 Team ID |

> iOS 与 Android 不同，没有「打个包发给手机直接装」的免费方式：真机安装必须由 Apple 证书签名（免费 Apple ID + Xcode 也能装到自己设备，但 7 天过期需重签，且仍需一台 Mac）。

## 用 AI 生成你自己的计划

计划是一份符合 `kuibu-plan v1` 格式的 JSON。完整字段说明见 [`docs/plan-format.md`](docs/plan-format.md)，可直接导入的样例见 [`docs/plan-sample.json`](docs/plan-sample.json)。

应用「设置」里的《格式说明》按钮会导出一份 Markdown，把它发给任意 AI，再配上一段提示词即可，例如：

```text
帮我生成一个学习计划

我的目标：<写清楚你要准备什么，比如 2027 年 3 月的某某考试 / 两个月学会吉他>
截止时间：<到哪天结束，比如 2027 年 4 月 10 日>
每天能投入：<比如工作日 1 小时、周末 3 小时>
基础：<你现在什么水平>
其他要求：<比如前期打基础后期刷真题、每周留一天复盘、必须包含哪些内容>
```

AI 返回的 JSON 保存为文件后，在「设置 → 导入计划」选中即可。计划主要包含：

- `meta`：标题、简介、考试 / 截止日期；
- `phases`：阶段划分（名称、日期、验收标准、主题色）；
- `days`：每日任务（必做 / 选做、题目、模板复习）；
- `problems`：题单（支持分组、难度、题目链接）；
- `templates`：需要间隔复习的知识点 / 套路；
- `strategy`：冲刺策略说明。

## 目录结构

```
src/
  components/   # 计划管理、计划选择器、吉祥物、庆祝动画、新手教程等
  pages/        # 今日 / 计划月历 / 题单 / 模板 / 进度
  store/        # zustand：计划（usePlan）与进度（useProgress）
  lib/          # 计划解析、日期、复习排期、进度、备份、提醒、配色
  types.ts      # 计划数据模型
docs/           # 计划格式说明与样例
scripts/        # 构建 APK、生成图标、导入 / 校验计划数据的脚本
tests/          # vitest 单元与交互测试
android/        # Capacitor Android 工程
```

## 数据与隐私

打卡进度、主题、提醒等全部保存在设备本地（localStorage），并通过「设置 → 备份」导出为 `.kuibu` 备份文件，不上传任何服务器。

个人的计划源文件与生成物（`data/`、`src/data/`）已在 `.gitignore` 中排除，不随仓库分发。
