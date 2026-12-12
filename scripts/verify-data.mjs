// 核对 src/data/plan.json 的结构与内容，有错时退出码为 1
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'src', 'data', 'plan.json')

const plan = JSON.parse(readFileSync(SRC, 'utf8'))
const { meta, days, problems, templates, phases, strategy } = plan

const errors = []
const notes = []
const err = (m) => errors.push(m)

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
function weekdayOf(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d) + n * 86400000)
  const p = (x) => String(x).padStart(2, '0')
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`
}

// ── 1) 日期连续性 ───────────────────────────────────────────────────────
if (days.length !== 122) err(`天数应为 122，实际 ${days.length}`)
const daySet = new Set(days.map((d) => d.date))
for (let i = 0; i < days.length; i += 1) {
  const expected = addDays(meta.startDate, i)
  if (days[i].date !== expected) {
    err(`第 ${i + 1} 天日期应为 ${expected}，实际 ${days[i].date}`)
    break
  }
  if (days[i].weekday && days[i].weekday !== weekdayOf(days[i].date)) {
    err(`${days[i].date} 星期标注为 ${days[i].weekday}，实际 ${weekdayOf(days[i].date)}`)
  }
  if (!days[i].items.length) err(`${days[i].date} 没有任务`)
  if (days[i].date < meta.startDate || days[i].date > meta.endDate) {
    err(`${days[i].date} 超出计划区间`)
  }
}

// ── 2) 题单 ─────────────────────────────────────────────────────────────
const canonical = problems.filter((p) => p.list !== '补充')
const extras = problems.filter((p) => p.list === '补充')
const byId = new Map(problems.map((p) => [p.id, p]))
const byCode = new Map(problems.map((p) => [p.code, p]))

if (canonical.length !== 90) err(`题单题数应为 90，实际 ${canonical.length}`)
const listCount = {}
for (const p of canonical) listCount[p.list] = (listCount[p.list] || 0) + 1
notes.push(`题单分布：${Object.entries(listCount).map(([k, v]) => `${k} ${v}`).join(' · ')}`)

const seqs = canonical.map((p) => p.seq).sort((a, b) => a - b)
for (let i = 0; i < seqs.length; i += 1) {
  if (seqs[i] !== i + 1) {
    err(`题单序号不连续：第 ${i + 1} 个是 ${seqs[i]}`)
    break
  }
}
for (const p of problems) {
  if (!p.url) err(`${p.code} 缺少链接`)
  if (!p.title) err(`${p.code} 缺少标题`)
}
for (const p of canonical) {
  for (const d of p.plannedDates) {
    if (!daySet.has(d)) err(`${p.code} 的计划日期 ${d} 不在每日列表里`)
  }
}

// ── 3) 模板 / 阶段 / 赛制 ───────────────────────────────────────────────
if (templates.length !== 31) err(`模板应为 31 个，实际 ${templates.length}`)
const tplIds = new Set(templates.map((t) => t.id))
for (let i = 1; i <= 31; i += 1) if (!tplIds.has(i)) err(`缺少模板 #${i}`)
if (phases.length !== 6) err(`阶段应为 6 个，实际 ${phases.length}`)
if (strategy.length !== 11) err(`赛制条目应为 11 条，实际 ${strategy.length}`)
for (const ph of phases) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ph.start) || !/^\d{4}-\d{2}-\d{2}$/.test(ph.end)) {
    err(`阶段「${ph.name}」日期异常：${ph.start} ~ ${ph.end}`)
  }
}

// ── 4) 任务条目 ─────────────────────────────────────────────────────────
const kindCount = {}
const referenced = new Set()
let itemTotal = 0
for (const day of days) {
  for (const it of day.items) {
    itemTotal += 1
    kindCount[it.kind] = (kindCount[it.kind] || 0) + 1
    if (!it.title) err(`${day.date} 有条目缺少标题`)
    if (it.kind === 'problem' || it.kind === 'exam') {
      if (it.problemId == null) {
        err(`${day.date} 「${it.title}」没有关联到题目`)
      } else {
        const p = byId.get(it.problemId)
        if (!p) err(`${day.date} 「${it.title}」关联了不存在的题目 id=${it.problemId}`)
        else referenced.add(p.id)
      }
    }
    if (it.kind === 'exam' && !/^\d{6}$/.test(String(it.trainingId || ''))) {
      err(`${day.date} 考试条目的题单号异常：${it.trainingId}`)
    }
  }
  for (const id of day.templateIds) {
    if (!tplIds.has(id)) err(`${day.date} 模板复习引用了不存在的模板 #${id}`)
  }
}
notes.push(`任务条目共 ${itemTotal} 条：${Object.entries(kindCount).map(([k, v]) => `${k} ${v}`).join(' · ')}`)

// ── 5) 人工复核清单 ─────────────────────────────────────────────────────
const unreferenced = canonical.filter((p) => !referenced.has(p.id))
if (unreferenced.length) {
  notes.push(`题单里未被任何一天引用的题（${unreferenced.length} 道）：`)
  for (const p of unreferenced) notes.push(`    #${p.seq} ${p.code} ${p.title}`)
}
if (extras.length) {
  notes.push(`题单外补充题（${extras.length} 道，需人工确认题号无误）：`)
  for (const p of extras) notes.push(`    ${p.code} ${p.title} · ${p.plannedDates.join(' / ')}`)
}
const noTemplateIds = days.filter((d) => d.templateReview && !d.templateIds.length)
if (noTemplateIds.length) {
  notes.push(`有模板复习文字但没匹配到模板（${noTemplateIds.length} 天）：`)
  for (const d of noTemplateIds) notes.push(`    ${d.date} 「${d.templateReview}」`)
}
const reviewDays = days.filter((d) => d.items.some((i) => i.review))
if (reviewDays.length) notes.push(`含二刷任务的天数：${reviewDays.length}`)

// ── 6) 抽样打印 ─────────────────────────────────────────────────────────
const SAMPLES = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2027-01-13', '2027-03-13', '2027-03-27', '2027-04-10']
const dayByDate = new Map(days.map((d) => [d.date, d]))
console.log('抽样核对：')
for (const date of SAMPLES) {
  const d = dayByDate.get(date)
  if (!d) {
    err(`抽样日期 ${date} 不存在`)
    continue
  }
  console.log(`\n  ${d.date} ${d.weekday} · ${d.phase} · ${d.topic}`)
  for (const it of d.items) {
    const flag = [it.optional ? '选做' : '', it.review ? '二刷' : ''].filter(Boolean).join('/')
    console.log(
      `    [${it.kind}] ${it.code ? it.code + ' ' : ''}${it.title}${flag ? ' (' + flag + ')' : ''}`,
    )
  }
  if (d.templateIds.length) {
    console.log(`    模板复习：${d.templateIds.map((id) => `#${id}`).join(' ')}`)
  }
}

// ── 输出 ────────────────────────────────────────────────────────────────
console.log('')
for (const n of notes) console.log(n)
console.log('')
if (errors.length) {
  console.log(`发现 ${errors.length} 个错误：`)
  for (const e of errors) console.log('  x ' + e)
  process.exitCode = 1
} else {
  console.log('结构核对通过')
}
