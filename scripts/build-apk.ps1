#requires -Version 5.1
<#
.SYNOPSIS
  跬步 Android APK 一键打包（Windows / PowerShell）。

.DESCRIPTION
  前端构建 → Capacitor 同步 → Gradle 出包 → 复制稳定副本 → 校验签名。
  工具链全部走 D 盘绿色解压目录，不依赖系统环境变量；Gradle 用解压版而非 wrapper，
  避免从 GitHub CDN 重新下载发行版（中国网络会被限速/重置）。

.PARAMETER Variant
  release（默认，用 android/keystore.properties 里的自签证书）或 debug。

.PARAMETER SkipWeb
  跳过 npm run build 与 npx cap sync android，只重打 Gradle（前端没改时省 1~2 分钟）。

.PARAMETER Clean
  先跑 gradle clean 再出包（排查缓存问题时用）。

.PARAMETER OutDir
  稳定副本目录，默认 D:\Android。

.PARAMETER NoCopy
  只出包，不复制稳定副本。

.PARAMETER NoVerify
  跳过 apksigner 签名校验。

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build-apk.ps1
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -SkipWeb
  npm run apk
#>
[CmdletBinding()]
param(
  [ValidateSet('release', 'debug')]
  [string]$Variant = 'release',
  [switch]$SkipWeb,
  [switch]$Clean,
  [string]$OutDir = 'D:\Android',
  [switch]$NoCopy,
  [switch]$NoVerify
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

if ([Console]::IsOutputRedirected) {
  try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
}

# ── 工具链位置 ───────────────────────────────────────────────────────────
$JdkHome     = 'D:\Android\jdk-21.0.13.0.2+1'
$AndroidHome = 'D:\Android\sdk'
$GradleHome  = 'D:\Android\gradle-8.14.3'
$GradleUser  = 'D:\Android\gradle-home'
$BuildTools  = '36.0.0'

$Root       = Split-Path -Parent $PSScriptRoot
$AndroidDir = Join-Path $Root 'android'
$GradleBat  = Join-Path $GradleHome 'bin\gradle.bat'
$ApkSigner  = Join-Path $AndroidHome "build-tools\$BuildTools\apksigner.bat"

$script:Start = Get-Date
function Step([string]$msg) {
  $elapsed = [int]((Get-Date) - $script:Start).TotalSeconds
  Write-Host ("[{0,4}s] {1}" -f $elapsed, $msg) -ForegroundColor Cyan
}
function Fail([string]$msg) {
  Write-Host ""
  Write-Host "打包失败：$msg" -ForegroundColor Red
  exit 1
}
function Invoke-Native([string]$exe, [string[]]$argv, [string]$label) {
  Step $label
  & $exe @argv
  if ($LASTEXITCODE -ne 0) { Fail "$label 退出码 $LASTEXITCODE" }
}

Write-Host ""
Write-Host "跬步 APK 打包 · $Variant" -ForegroundColor White
Write-Host ("项目 {0}" -f $Root)
Write-Host ""

# ── 0. 环境自检 ──────────────────────────────────────────────────────────
Step '检查工具链'
foreach ($p in @(
    @{ Path = (Join-Path $JdkHome 'bin\java.exe'); Name = 'JDK 21' },
    @{ Path = (Join-Path $AndroidHome 'platform-tools'); Name = 'Android SDK platform-tools' },
    @{ Path = $GradleBat; Name = 'Gradle 8.14.3' },
    @{ Path = (Join-Path $AndroidHome "build-tools\$BuildTools"); Name = "build-tools $BuildTools" }
  )) {
  if (-not (Test-Path $p.Path)) { Fail "缺少 $($p.Name)：$($p.Path)" }
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { Fail '找不到 npm.cmd，请先装 Node 并加入 PATH' }

$env:JAVA_HOME = $JdkHome
$env:ANDROID_HOME = $AndroidHome
$env:GRADLE_USER_HOME = $GradleUser
$env:PATH = (Join-Path $JdkHome 'bin') + ';' + $env:PATH

$LocalProps = Join-Path $AndroidDir 'local.properties'
if (-not (Test-Path $LocalProps)) {
  Step '生成 android/local.properties'
  Set-Content -Path $LocalProps -Value ("sdk.dir=" + ($AndroidHome -replace '\\', '/')) -Encoding ASCII
}

$KeyProps = Join-Path $AndroidDir 'keystore.properties'
if ($Variant -eq 'release') {
  if (-not (Test-Path $KeyProps)) {
    Fail "缺少 android/keystore.properties（release 签名配置）。debug 包请用 -Variant debug。"
  }
  $storeLine = (Get-Content $KeyProps | Where-Object { $_ -match '^\s*storeFile\s*=' } | Select-Object -First 1)
  if ($storeLine) {
    $storeFile = ($storeLine -split '=', 2)[1].Trim()
    if (-not [System.IO.Path]::IsPathRooted($storeFile)) { $storeFile = Join-Path $AndroidDir $storeFile }
    if (-not (Test-Path $storeFile)) { Fail "keystore 不存在：$storeFile（更新包必须用同一证书，否则安卓拒绝覆盖安装）" }
  }
}

# ── 1. 前端构建 + Capacitor 同步 ─────────────────────────────────────────
Push-Location $Root
try {
  if ($SkipWeb) {
    Step '跳过前端构建（-SkipWeb）'
  } else {
    Invoke-Native 'npm.cmd' @('run', 'build') '前端构建（tsc --noEmit + vite build）'
    Invoke-Native 'npx.cmd' @('cap', 'sync', 'android') 'Capacitor 同步 web 资源到 android/'
  }

  # ── 2. Gradle 出包 ────────────────────────────────────────────────────
  $task = if ($Variant -eq 'release') { 'assembleRelease' } else { 'assembleDebug' }
  $gradleArgs = @()
  if ($Clean) { $gradleArgs += 'clean' }
  $gradleArgs += @($task, '--no-daemon', '--console=plain')
  Push-Location $AndroidDir
  try {
    Invoke-Native $GradleBat $gradleArgs "Gradle $task"
  } finally {
    Pop-Location
  }
} finally {
  Pop-Location
}

# ── 3. 定位产物 ──────────────────────────────────────────────────────────
$ApkPath = Join-Path $AndroidDir "app\build\outputs\apk\$Variant\app-$Variant.apk"
if (-not (Test-Path $ApkPath)) { Fail "找不到产物：$ApkPath" }
$apk = Get-Item $ApkPath
$sizeMb = [math]::Round($apk.Length / 1MB, 2)

$versionName = '1.0'
$gradleFile = Join-Path $AndroidDir 'app\build.gradle'
if (Test-Path $gradleFile) {
  $m = Select-String -Path $gradleFile -Pattern 'versionName\s+"([^"]+)"' | Select-Object -First 1
  if ($m) { $versionName = $m.Matches[0].Groups[1].Value }
}

# ── 4. 签名校验 ──────────────────────────────────────────────────────────
if (-not $NoVerify) {
  if (Test-Path $ApkSigner) {
    Step 'apksigner 校验签名'
    $certs = & $ApkSigner verify --print-certs $ApkPath 2>&1
    if ($LASTEXITCODE -ne 0) { Fail "apksigner 校验失败：$certs" }
    $dn = ($certs | Select-String 'Signer #1 certificate DN' | Select-Object -First 1)
    if ($dn) { Write-Host ("        {0}" -f $dn.ToString().Trim()) -ForegroundColor DarkGray }
    if ($certs -match 'Android Debug') { Fail '包是 debug 证书签的，无法与 release 包互相覆盖安装' }
  } else {
    Write-Host '        跳过签名校验：找不到 apksigner.bat' -ForegroundColor Yellow
  }
}

# ── 5. 稳定副本 ──────────────────────────────────────────────────────────
$copyPath = $null
if (-not $NoCopy) {
  if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
  $copyPath = Join-Path $OutDir ("kuibu-{0}-{1}.apk" -f $versionName, $Variant)
  Copy-Item -Path $ApkPath -Destination $copyPath -Force
  Step "复制稳定副本 → $copyPath"
}

# ── 6. 汇总 ──────────────────────────────────────────────────────────────
$total = [int]((Get-Date) - $script:Start).TotalSeconds
Write-Host ""
Write-Host '打包完成' -ForegroundColor Green
Write-Host ("  变体      {0}" -f $Variant)
Write-Host ("  版本      {0}" -f $versionName)
Write-Host ("  产物      {0}" -f $ApkPath)
Write-Host ("  大小      {0} MB" -f $sizeMb)
if ($copyPath) { Write-Host ("  稳定副本  {0}" -f $copyPath) }
Write-Host ("  耗时      {0}s" -f $total)
Write-Host ""
Write-Host '安装到手机（覆盖安装保留数据，证书必须与旧包一致）：' -ForegroundColor White
Write-Host ("  adb install -r `"{0}`"" -f $(if ($copyPath) { $copyPath } else { $ApkPath }))
Write-Host ""
Write-Host '提醒：今后所有更新都必须用 D:\Android\kuibu-release.jks 签名，请备份该文件与口令。' -ForegroundColor Yellow
exit 0
