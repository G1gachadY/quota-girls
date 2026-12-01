import { useEffect, useRef, useState } from 'react'
import { MAX_VALUE_DAYS } from '@shared/pricing'
import s from './DaysPicker.module.css'

const PRESETS = [7, 60, 90, 180, 365]

/**
 * 统计区间切换条最后一格：自定义天数（1–365，0 = 全部记录）。
 * 点一下选中并展开编辑框；选预设或输入天数后应用。
 */
export function DaysPicker({
  days,
  active,
  onSelect,
  onChange,
  activeClass
}: {
  days: number | undefined
  active: boolean
  onSelect: () => void
  onChange: (days: number) => void
  activeClass?: string
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const wrap = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    if (days != null) onSelect()
    if (!open) setText(days && days > 0 ? String(days) : '')
    setOpen(!open)
  }
  const apply = (n: number) => {
    onChange(n)
    onSelect()
    setOpen(false)
  }
  const typed = Number(text)
  const valid = text !== '' && Number.isInteger(typed) && typed >= 1 && typed <= MAX_VALUE_DAYS

  const label = days == null ? '自定义' : days === 0 ? '全部' : `${days}天`
  return (
    <span ref={wrap} className={s.wrap}>
      <button className={active ? activeClass : undefined} onClick={toggle} aria-expanded={open} title="自定义统计天数">
        {label}
        <span className={s.caret} aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className={s.pop} role="dialog" aria-label="自定义统计天数">
          <div className={s.head}>统计最近几天（按自然日，含今天）</div>
          <form
            className={s.inputRow}
            onSubmit={(e) => {
              e.preventDefault()
              if (valid) apply(typed)
            }}
          >
            <input
              className={s.input}
              type="number"
              min={1}
              max={MAX_VALUE_DAYS}
              step={1}
              value={text}
              placeholder="1–365"
              autoFocus
              onChange={(e) => setText(e.target.value)}
            />
            <span className={s.unit}>天</span>
            <button type="submit" className={s.ok} disabled={!valid}>
              确定
            </button>
          </form>
          <div className={s.chips}>
            {PRESETS.map((n) => (
              <button key={n} className={days === n ? s.chipOn : undefined} onClick={() => apply(n)}>
                {n}天
              </button>
            ))}
            <button className={days === 0 ? s.chipOn : undefined} onClick={() => apply(0)}>
              全部
            </button>
          </div>
        </div>
      )}
    </span>
  )
}
