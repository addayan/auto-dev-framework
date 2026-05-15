const BASE = 'http://localhost:3721/api'

export interface TaskData {
  id: string
  title: string
  status: string
  level: string
  priority: string
  owner: string
  path: string
  fileName: string
  updatedAt: string
  summary: string
  markdown: string
}
export interface StatusData {
  projectName: string
  autoRoot: string
  projectRoot: string
  counts: Record<string, number>
}
export interface LogData {
  fileName: string
  path: string
  updatedAt: string
  size: number
  preview: string
}
export interface SafetyCheck {
  name: string
  pass: boolean
}
export interface ValidationResult {
  valid: boolean
  level: string
  errors: string[]
  warnings: string[]
  suggestions: string[]
  checks?: SafetyCheck[]
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export function getStatus(): Promise<StatusData> {
  return fetchJson(`${BASE}/status`)
}

export function searchTasks(q: string): Promise<TaskData[]> {
  return fetchJson(`${BASE}/tasks/search?q=${encodeURIComponent(q)}`)
}

export function getTasks(): Promise<TaskData[]> {
  return fetchJson(`${BASE}/tasks`)
}

export function getTaskContent(filePath: string): Promise<{ content: string; path: string }> {
  return fetchJson(`${BASE}/tasks/data?path=${encodeURIComponent(filePath)}`)
}

export function getLogs(): Promise<LogData[]> {
  return fetchJson(`${BASE}/logs`)
}

export function getLogContent(filePath: string): Promise<{ content: string; path: string }> {
  return fetchJson(`${BASE}/logs/data?path=${encodeURIComponent(filePath)}`)
}

export function getPendingTasks(): Promise<TaskData[]> {
  return fetchJson(`${BASE}/pending`)
}

export function validateTaskMarkdown(markdown: string): Promise<ValidationResult> {
  return fetchJson(`${BASE}/task/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ markdown }),
  })
}

export function importPendingTask(markdown: string, source = 'gpt'): Promise<{ success: boolean; path: string; fileName: string; validation: ValidationResult }> {
  return fetchJson(`${BASE}/pending/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ markdown, source }),
  })
}

export function confirmPendingTask(filePath: string): Promise<{ success: boolean; inboxPath: string; fileName: string }> {
  return fetchJson(`${BASE}/pending/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: filePath }),
  })
}
export function batchConfirmPending(paths: string[]): Promise<{ success: boolean; total: number; successCount: number; failCount: number; results: { path: string; success: boolean; fileName?: string; error?: string }[] }> {
  return fetchJson(`${BASE}/pending/batch-confirm`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths }),
  })
}

export interface WorkerStatus {
  running: boolean
  lockExists: boolean
  lockPath: string
  runningCount: number
  inboxCount: number
  failedCount: number
  latestLog: { fileName: string; updatedAt: string; preview: string } | null
  health: string
  warnings: string[]
  errors: string[]
  model: string
  rawModel?: string
  useOpenCodeCurrentModel?: boolean
  checkedAt: string
}

export function getWorkerStatus(): Promise<WorkerStatus> {
  return fetchJson(`${BASE}/worker/status`)
}

export interface PreflightCheck {
  key: string; name: string; status: string; message: string
}
export interface PreflightResult {
  canStart: boolean
  riskLevel: string
  summary: string
  checks: PreflightCheck[]
  blockingIssues: string[]
  warnings: string[]
  suggestions: string[]
  counts: Record<string, number>
  latestLog: { fileName: string; updatedAt: string; hasErrorKeyword: boolean } | null
  model: string
  rawModel?: string
  useOpenCodeCurrentModel?: boolean
  checkedAt: string
}
export function getWorkerPreflight(): Promise<PreflightResult> {
  return fetchJson(`${BASE}/worker/preflight`)
}

export interface WorkerActionResult {
  success: boolean
  message: string
}

export function startWorker(): Promise<WorkerActionResult> {
  return fetchJson(`${BASE}/worker/start`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
  })
}

export function stopWorker(): Promise<WorkerActionResult> {
  return fetchJson(`${BASE}/worker/stop`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
  })
}

export interface SplitTask {
  seq: number; title: string; type: string; level: string; mainRole: string
  isReadonly: boolean; goal: string; markdown: string
}
export function splitBatchPreview(batchName: string, riskType: string, tasks: { title: string; type: string; goal?: string }[]): Promise<SplitTask[]> {
  return fetchJson(`${BASE}/batch-plan/split-preview`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batchName, riskType, tasks }),
  })
}
export function splitBatchSave(batchName: string, riskType: string, tasks: { title: string; type: string; markdown: string }[]): Promise<{ success: boolean; saved: { fileName: string; path: string; title: string; type: string }[]; failed: { index: number; error: string }[] }> {
  return fetchJson(`${BASE}/batch-plan/split-save`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batchName, riskType, tasks }),
  })
}

export interface CollabReport {
  fileName: string; type: string; path: string; dir: string
  updatedAt: string; preview: string; markdown: string; size: number
}
export function getNextTasks(): Promise<TaskData[]> {
  return fetchJson(`${BASE}/next-tasks`)
}

export function saveTaskFile(filePath: string, content: string): Promise<{ success: boolean; message: string }> {
  return fetchJson(`${BASE}/tasks/save`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: filePath, content }),
  })
}

export function deleteTask(filePath: string): Promise<{ success: boolean; message: string }> {
  return fetchJson(`${BASE}/tasks/delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: filePath }),
  })
}

export function getCollabReports(): Promise<CollabReport[]> {
  return fetchJson(`${BASE}/collab/reports`)
}
