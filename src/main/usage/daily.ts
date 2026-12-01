/**
 * 每日用量汇总：%APPDATA%\QuotaGirls\usage-daily.json
 *
 * Claude Code 默认会删掉 30 天前的本机会话记录，额度娘把每个已结束的自然日按模型汇总另存一份
 * （只有模型名、请求数、tokens、金额，不含任何对话内容），以后就能看超过 30 天的用量。
 * 同一天以 tokens 多的为准：本机记录被清理掉一部分后，不会用更少的数据覆盖已存的那天。
 */
import path from 'node:path'
import { app } from 'electron'
import { dayKey, rollupEvents, rollupTokens, type ModelPrice, type UsageRollup } from '../../shared/pricing'
import type { UsageEvent } from '../providers/types'
import { JsonFile } from '../store'

interface DailyFile {
  v: 1
  platforms: Record<string, Record<string, UsageRollup>>
}

/** 每日汇总保留约 3 年 */
const KEEP_DAYS = 1100

let file: JsonFile<DailyFile> | null = null

function normalize(raw: unknown): DailyFile {
  const r = raw as Partial<DailyFile> | null
  const out: DailyFile = { v: 1, platforms: {} }
  if (!r || typeof r.platforms !== 'object' || !r.platforms) return out
  for (const [p, days] of Object.entries(r.platforms)) {
    if (!days || typeof days !== 'object') continue
    const keep: Record<string, UsageRollup> = {}
    for (const [k, d] of Object.entries(days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d && Array.isArray(d.rows)) keep[k] = d
    }
    out.platforms[p] = keep
  }
  return out
}

function db(): JsonFile<DailyFile> {
  file ??= new JsonFile(path.join(app.getPath('userData'), 'usage-daily.json'), () => ({ v: 1, platforms: {} }), normalize)
  return file
}

function groupByDay(events: UsageEvent[]): Map<string, UsageEvent[]> {
  const out = new Map<string, UsageEvent[]>()
  for (const e of events) {
    const k = dayKey(e.t)
    let list = out.get(k)
    if (!list) out.set(k, (list = []))
    list.push(e)
  }
  return out
}

/** 把今天以前、本机记录里有的每一天存下来 */
export function persistDays(platform: string, events: UsageEvent[], extra: ModelPrice[], now: number): void {
  const today = dayKey(now)
  const f = db()
  const days = (f.data.platforms[platform] ??= {})
  let dirty = false
  for (const [k, list] of groupByDay(events)) {
    if (k >= today) continue
    const live = rollupEvents(list, -Infinity, Infinity, extra)
    const old = days[k]
    if (old && rollupTokens(live) < rollupTokens(old)) continue
    if (old && JSON.stringify(old) === JSON.stringify(live)) continue
    days[k] = live
    dirty = true
  }
  const oldest = dayKey(now - KEEP_DAYS * 86400_000)
  for (const k of Object.keys(days)) {
    if (k < oldest) {
      delete days[k]
      dirty = true
    }
  }
  if (dirty) f.saveSoon(3000)
}

/** 已存的每日汇总（键为 YYYY-MM-DD） */
export function storedDays(platform: string): Record<string, UsageRollup> {
  return db().data.platforms[platform] ?? {}
}

export function flushDaily(): void {
  file?.saveNow()
}
