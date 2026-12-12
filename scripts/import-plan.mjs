// 从 data/plan-source.xlsx 生成 src/data/plan.json
// 零系统依赖：fflate 解 zip，手写 XML 解析（xlsx 结构固定，不需要完整解析器）
import { unzipSync, strFromU8 } from 'fflate'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'data', 'plan-source.xlsx')
const OUT = join(ROOT, 'src', 'data', 'plan.json')

const PLAN_START = '2026-12-10'
const PLAN_END = '2027-04-10'
const EXAM_DATE = '2027-04-10'

const warnings = []
const warn = (msg) => {
  warnings.push(msg)
  console.warn('  ! ' + msg)
}

// ── XML / xlsx 解析 ──────────────────────────────────────────────────────
function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&')
}

function parseSharedStrings(xml) {
  const out = []
  for (const m of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const cleaned = m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')
    let text = ''
    for (const t of cleaned.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) text += t[1]
    out.push(decodeXml(text))
  }
  return out
}

function colToIndex(letters) {
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

// 返回 Map<行号, 单元格数组>，行号取 <row r="...">，避免跳行导致下标错位
function parseSheet(xml, strings) {
  const rows = new Map()
  for (const rm of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowNum = Number((rm[1].match(/\br="(\d+)"/) || [])[1] || rows.size + 1)
    const cells = []
    for (const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]
      const inner = cm[2] ?? ''
      const ref = attrs.match(/\br="([A-Z]+)\d+"/)
      const col = ref ? colToIndex(ref[1]) : cells.length
      const type = (attrs.match(/\bt="([^"]+)"/) || [])[1] ?? ''
      let value = ''
      if (type === 's') {
        const v = inner.match(/<v>(\d+)<\/v>/)
        value = v ? (strings[Number(v[1])] ?? '') : ''
      } else if (type === 'inlineStr') {
        let text = ''
        for (const t of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) text += t[1]
        value = decodeXml(text)
      } else if (type === 'b') {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)
        value = v ? v[1] === '1' : false
      } else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)
        value = v ? decodeXml(v[1]) : ''
      }
      cells[col] = value
    }
    rows.set(rowNum, cells)
  }
  return rows
}

const cell = (rows, r, c) => {
  const row = rows.get(r)
  const v = row ? row[c] : ''
  return typeof v === 'string' ? v.trim() : v ?? ''
}

// ── 日期工具（全部走 Date.UTC，避免本地时区与 "12-10" 这类无年份字符串）────
const pad = (n) => String(n).padStart(2, '0')
const toIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`

function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d) + n * 86400000)
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
function weekdayOf(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

// "12-10" → "2026-12-10"；落在计划区间外返回 null（"机动" 之类也返回 null）
function monthDayToIso(md) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(md).trim())
  if (!m) return null
  const iso = toIso(Number(m[1]) >= 10 ? 2026 : 2027, Number(m[1]), Number(m[2]))
  return iso >= PLAN_START && iso <= PLAN_END ? iso : null
}

function parsePlannedDates(raw) {
  return String(raw || '')
    .split('/')
    .map((s) => monthDayToIso(s))
    .filter(Boolean)
}

// ── 链接 ────────────────────────────────────────────────────────────────
function luoguUrl(code) {
  if (/^(P|B|U)\d+$/.test(code)) return `https://www.luogu.com.cn/problem/${code}`
  if (/^CF\d+[A-Z]?$/.test(code)) return `https://www.luogu.com.cn/problem/${code}`
  if (/^AT_[a-z0-9]+_[a-z0-9]+$/.test(code)) return `https://www.luogu.com.cn/problem/${code}`
  return ''
}

function cfUrl(code) {
  const m = /^CF(\d+)([A-Z]?)$/.exec(code)
  return m ? `https://codeforces.com/problemset/problem/${m[1]}/${m[2] || 'A'}` : ''
}

const trainingUrl = (id) => `https://www.luogu.com.cn/training/${id}`

// ── 模板关键词（长词优先，命中后从文本里挖掉，避免 "二分答案" 又被 "二分" 命中）──
const TEMPLATE_KEYWORDS = [
  ['sort', 1],
  ['二分答案', 9],
  ['二分', 2],
  ['前缀和', 3],
  ['差分', 4],
  ['记忆化', 5],
  ['dfs', 6],
  ['回溯', 7],
  ['bfs', 8],
  ['单调栈', 10],
  ['并查集', 11],
  ['邻接表', 12],
  ['拓扑', 13],
  ['dijkstra', 14],
  ['floyd', 15],
  ['kruskal', 16],
  ['单调队列', 17],
  ['堆', 18],
  ['01背包', 19],
  ['完全背包', 20],
  ['多重背包', 21],
  ['区间dp', 22],
  ['树形dp', 23],
  ['状压dp', 24],
  ['lis', 25],
  ['数位dp', 26],
  ['gcd', 27],
  ['快速幂', 28],
  ['线性筛', 29],
  ['高精度', 30],
  ['kmp', 31],
]

function matchTemplates(text) {
  let norm = String(text || '')
    .toLowerCase()
    .replace(/\s+/g, '')
  const ids = new Set()
  for (const [kw, id] of TEMPLATE_KEYWORDS) {
    const isAscii = /^[\x20-\x7e]+$/.test(kw)
    const hit = isAscii ? new RegExp(`\\b${kw}\\b`).test(norm) : norm.includes(kw)
    if (!hit) continue
    ids.add(id)
    norm = norm.split(kw).join(' ')
  }
  return [...ids].sort((a, b) => a - b)
}

// ── 题号 / 题单引用抽取 ──────────────────────────────────────────────────
const CODE_PATTERN = /\b(P\d{3,5}|B\d{3,5}|U\d{5,6}|CF\d{3,5}[A-Z]?|AT_[a-z0-9]+_[a-z0-9]+)\b/g
const findCodes = (s) => [...String(s).matchAll(CODE_PATTERN)].map((m) => m[1])

const TASK_HINT =
  /(限时|挑\s*\d+\s*题|周测|验收|复盘|错题|模板默写|默写|订正|只看模板|翻错题本|各写\s*1\s*遍|手写)/
const isTemplateText = (s) => /(模板|默写)/.test(s)

function cleanTitle(clause, code) {
  let t = clause
  if (code) t = t.split(code).join(' ')
  t = t.replace(/(省一|国赛|真题|补充|热身)\s*#?\s*\d*\s*/g, ' ')
  t = t.replace(/[\s:：,，]+/g, ' ').trim()
  t = t.replace(/^[、；;]+|[、；;]+$/g, '').trim()
  return t || clause.trim()
}

// ── 主流程 ──────────────────────────────────────────────────────────────
console.log('读取 ' + SRC)
const files = unzipSync(new Uint8Array(readFileSync(SRC)))
const strings = parseSharedStrings(strFromU8(files['xl/sharedStrings.xml']))

const wbXml = strFromU8(files['xl/workbook.xml'])
const relsXml = strFromU8(files['xl/_rels/workbook.xml.rels'])
const relMap = new Map()
for (const m of relsXml.matchAll(/<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) {
  relMap.set(m[1], m[2])
}
const sheetFile = new Map()
for (const m of wbXml.matchAll(/<sheet\b([^>]*)\/?>/g)) {
  const name = (m[1].match(/\bname="([^"]+)"/) || [])[1]
  const rid = (m[1].match(/\br:id="([^"]+)"/) || [])[1]
  const target = relMap.get(rid)
  if (name && target) sheetFile.set(decodeXml(name), 'xl/' + target.replace(/^\/?xl\//, ''))
}

const sheet = (name) => {
  const f = sheetFile.get(name)
  if (!f || !files[f]) throw new Error(`找不到工作表 ${name}`)
  return parseSheet(strFromU8(files[f]), strings)
}

const sPlan = sheet('总计划')
const sProblems = sheet('题单进度')
const sPhases = sheet('阶段总览')
const sTemplates = sheet('模板清单')
const sStrategy = sheet('赛制与策略')

// 1) 题单 90 题
const problems = []
const bySeq = new Map()
const byCode = new Map()
for (let r = 4; r <= 93; r += 1) {
  const seq = Number(cell(sProblems, r, 0))
  const list = String(cell(sProblems, r, 1))
  const code = String(cell(sProblems, r, 2))
  const title = String(cell(sProblems, r, 3))
  if (!seq || !code) continue
  const isTraining = list === '真题'
  const note = String(cell(sProblems, r, 6))
  const p = {
    id: seq,
    seq,
    list,
    code,
    title,
    difficulty: isTraining ? 0 : Number(cell(sProblems, r, 4)) || 0,
    plannedDates: parsePlannedDates(cell(sProblems, r, 5)),
    optional: note.includes('选做'),
    note,
    url: isTraining ? trainingUrl(code) : luoguUrl(code),
    altUrl: isTraining ? '' : cfUrl(code),
  }
  problems.push(p)
  bySeq.set(seq, p)
  byCode.set(code, p)
}

// 2) 模板 31 个
const templates = []
for (let r = 3; r <= 33; r += 1) {
  const id = Number(cell(sTemplates, r, 0))
  const name = String(cell(sTemplates, r, 1))
  if (!id || !name) continue
  templates.push({
    id,
    name,
    firstLearn: monthDayToIso(cell(sTemplates, r, 2)) || '',
    requirement: String(cell(sTemplates, r, 3)),
  })
}

// 3) 阶段与赛制
const phases = []
for (let r = 3; r <= 8; r += 1) {
  const name = String(cell(sPhases, r, 0))
  if (!name) continue
  const range = String(cell(sPhases, r, 1)).trim()
  const [start, end] = range.includes('~')
    ? range.split('~').map((s) => s.trim())
    : [range, range]
  phases.push({
    name,
    start,
    end,
    days: Number(cell(sPhases, r, 2)) || 0,
    content: String(cell(sPhases, r, 3)),
    acceptance: String(cell(sPhases, r, 4)),
  })
}

const strategy = []
for (let r = 3; r <= 13; r += 1) {
  const category = String(cell(sStrategy, r, 0))
  if (!category) continue
  strategy.push({
    category,
    point: String(cell(sStrategy, r, 1)),
    action: String(cell(sStrategy, r, 2)),
  })
}

// 4) 补充题（题单里没有的题，按题号去重）
const extras = new Map()
function getExtra(code, title, date) {
  let p = extras.get(code)
  if (!p) {
    p = {
      id: `x-${code}`,
      seq: null,
      list: '补充',
      code,
      title,
      difficulty: 0,
      plannedDates: [],
      optional: false,
      note: '题单外补充题',
      url: luoguUrl(code),
      altUrl: cfUrl(code),
    }
    extras.set(code, p)
  } else if (title && title.length > p.title.length) {
    p.title = title
  }
  if (date && !p.plannedDates.includes(date)) p.plannedDates.push(date)
  return p
}

// 5) 每日任务解析
function parseItems(raw, date) {
  const text = String(raw || '').trim()
  if (!text) return []

  const exam = /洛谷题单\s*(\d{6})/.exec(text)
  if (exam) {
    const id = exam[1]
    const title = text.split('（洛谷题单')[0].trim()
    const canonical = byCode.get(id)
    return [
      {
        kind: 'exam',
        problemId: canonical ? canonical.id : null,
        trainingId: id,
        code: id,
        title: canonical ? canonical.title : title,
        raw: text,
      },
    ]
  }

  const codes = findCodes(text)
  const hasRef = /(省一|国赛)\s*#\s*\d+/.test(text)
  if (!codes.length && !hasRef && TASK_HINT.test(text)) {
    return [{ kind: isTemplateText(text) ? 'template' : 'task', title: text, raw: text }]
  }

  const items = []
  let pending = []
  let lastList = null
  const flush = () => {
    if (!pending.length) return
    const joined = pending.join('、')
    items.push({
      kind: isTemplateText(joined) ? 'template' : 'task',
      title: joined,
      raw: joined,
    })
    pending = []
  }

  for (const clause of text
    .split(/[、；;]/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    const refMatch = /(省一|国赛)\s*#\s*(\d+)/.exec(clause)
    const bareRef = refMatch ? null : /#\s*(\d+)/.exec(clause)
    const clauseCodes = findCodes(clause)

    if (!refMatch && !bareRef && !clauseCodes.length) {
      pending.push(clause)
      continue
    }
    flush()

    const list = refMatch ? refMatch[1] : bareRef ? lastList : null
    const n = refMatch ? Number(refMatch[2]) : bareRef ? Number(bareRef[1]) : null
    if (refMatch) lastList = refMatch[1]
    const refProblem = list && n ? bySeq.get(list === '省一' ? n : 50 + n) : null
    if (list && n && !refProblem) warn(`${date} 引用了不存在的题单：${list}#${n}`)

    const optional = clause.includes('选做')
    const review = clause.includes('二刷')

    if (refProblem && clauseCodes.length && refProblem.code !== clauseCodes[0]) {
      warn(`${date} 「${clause}」的题单引用与题号不一致，拆成两条`)
      items.push({
        kind: 'problem',
        problemId: refProblem.id,
        code: refProblem.code,
        title: refProblem.title,
        raw: clause,
        optional: optional || refProblem.optional,
        review,
      })
      for (const code of clauseCodes) {
        const canonical = byCode.get(code)
        const p = canonical || getExtra(code, cleanTitle(clause, code), date)
        items.push({
          kind: 'problem',
          problemId: p.id,
          code: p.code,
          title: p.title,
          raw: clause,
          optional: optional || p.optional,
          review,
        })
      }
      continue
    }

    if (refProblem) {
      items.push({
        kind: 'problem',
        problemId: refProblem.id,
        code: refProblem.code,
        title: refProblem.title,
        raw: clause,
        optional: optional || refProblem.optional,
        review,
      })
      continue
    }

    for (const code of clauseCodes) {
      const canonical = byCode.get(code)
      const p = canonical || getExtra(code, cleanTitle(clause, code), date)
      items.push({
        kind: 'problem',
        problemId: p.id,
        code: p.code,
        title: p.title,
        raw: clause,
        optional: optional || p.optional,
        review,
      })
    }
  }
  flush()
  return items
}

const days = []
for (let r = 4; r <= 125; r += 1) {
  const date = String(cell(sPlan, r, 0))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    if (date) warn(`第 ${r} 行日期格式异常：${date}`)
    continue
  }
  const templateReview = String(cell(sPlan, r, 6))
  const items = parseItems(cell(sPlan, r, 4), date)
  days.push({
    date,
    weekday: String(cell(sPlan, r, 1)),
    phase: String(cell(sPlan, r, 2)),
    topic: String(cell(sPlan, r, 3)),
    goal: String(cell(sPlan, r, 5)),
    templateReview,
    templateIds: matchTemplates(templateReview),
    note: String(cell(sPlan, r, 7)),
    items,
  })
  if (!items.length) warn(`${date} 没有解析出任何任务：「${cell(sPlan, r, 4)}」`)
}

const allProblems = [...problems, ...extras.values()]

const plan = {
  meta: {
    title: String(cell(sPlan, 1, 0)),
    intro: String(cell(sPlan, 2, 0)),
    startDate: PLAN_START,
    endDate: PLAN_END,
    examDate: EXAM_DATE,
    examWindow: '9:00–13:00',
    generatedFrom: 'data/plan-source.xlsx',
  },
  phases,
  days,
  problems: allProblems,
  templates,
  strategy,
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(plan, null, 2) + '\n', 'utf8')

console.log(`已生成 ${OUT}`)
console.log(
  `  天数 ${days.length} · 题单 ${problems.length} · 补充题 ${extras.size} · 模板 ${templates.length} · 阶段 ${phases.length} · 赛制 ${strategy.length}`,
)
console.log(`  警告 ${warnings.length} 条`)
if (warnings.length) process.exitCode = 0
