export type ItemKind = 'problem' | 'template' | 'task' | 'exam'

export interface PlanItem {
  kind: ItemKind
  problemId: number | string | null
  code?: string
  trainingId?: string
  title: string
  raw: string
  url?: string
  optional?: boolean
  review?: boolean
}

export interface PlanDay {
  date: string
  weekday: string
  phase: string
  topic: string
  goal: string
  templateReview: string
  templateIds: number[]
  note: string
  items: PlanItem[]
}

export interface PlanProblem {
  id: number | string
  seq: number | null
  list: string
  code: string
  title: string
  difficulty: number
  plannedDates: string[]
  optional: boolean
  note: string
  url: string
  altUrl: string
}

export interface PlanTemplate {
  id: number
  name: string
  firstLearn: string
  requirement: string
}

export interface PlanPhase {
  name: string
  start: string
  end: string
  days: number
  content: string
  acceptance: string
}

export interface PlanStrategy {
  category: string
  point: string
  action: string
}

export interface PlanMeta {
  title: string
  intro: string
  startDate: string
  endDate: string
  examDate: string
  examWindow: string
  generatedFrom: string
}

export interface Plan {
  meta: PlanMeta
  phases: PlanPhase[]
  days: PlanDay[]
  problems: PlanProblem[]
  templates: PlanTemplate[]
  strategy: PlanStrategy[]
}

export type ProblemStatus = 'todo' | 'ac' | 'skip'

export interface TemplateState {
  learnedDate: string
  reviews: boolean[]
}

export interface WrongEntry {
  id: string
  code: string
  point: string
  stuck: string
  createdAt: string
  resolved: boolean
}
