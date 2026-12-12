// 颜色走 CSS 变量，浅色主题在 index.css 里整体换一套，组件不用改类名
export function phaseColor(name: string, index = -1): string {
  const m = /P(\d)/.exec(name)
  if (m) {
    const n = Number(m[1])
    if (n >= 1 && n <= 5) return `var(--phase-p${n})`
  }
  if (name.includes('比赛') || name.includes('真题') || name.includes('考试')) {
    return 'var(--phase-exam)'
  }
  // 自定义计划的阶段名没有 P1/P2 编号，按顺序取色
  if (index >= 0) return `var(--phase-p${(index % 5) + 1})`
  return 'var(--phase-default)'
}

export function difficultyColor(difficulty: number, list: string): string {
  if (list === '真题' || !difficulty) return 'var(--diff-none)'
  if (difficulty <= 3) return 'var(--diff-easy)'
  if (difficulty <= 5) return 'var(--diff-mid)'
  return 'var(--diff-hard)'
}

// 手机 WebView 不支持 color-mix，底色改用 index.css 里预调好的 -soft 变量
export function tint(color: string): string {
  return `var(${color.slice(4, -1)}-soft)`
}
