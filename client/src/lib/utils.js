export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export function formatCurrency(amount, currency = 'BRL') {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount)
}

function padDatePart(value) {
  return String(value).padStart(2, '0')
}

export function toDateInputValue(date) {
  if (!date) return ''

  if (typeof date === 'string') {
    const match = date.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (match) {
      const dateOnly = `${match[1]}-${match[2]}-${match[3]}`
      const [year, month, day] = dateOnly.split('-').map(Number)
      const localStart = new Date(year, month - 1, day).toISOString().slice(0, 19)
      const isDateOnly = date.length === 10
      const isLegacyUtcStart = date.startsWith(`${dateOnly}T00:00:00`)
      const isLocalStart = date.startsWith(localStart)

      if (isDateOnly || isLegacyUtcStart || isLocalStart) return dateOnly
    }
  }

  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''

  const year = parsed.getFullYear()
  const month = padDatePart(parsed.getMonth() + 1)
  const day = padDatePart(parsed.getDate())
  return `${year}-${month}-${day}`
}

export function todayInputValue() {
  return toDateInputValue(new Date())
}

export function toApiDateTime(dateValue, endOfDay = false) {
  if (!dateValue) return null

  const [year, month, day] = dateValue.split('-').map(Number)
  if (!year || !month || !day) return null

  const date = new Date(
    year,
    month - 1,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0
  )

  return date.toISOString()
}

export function formatDate(date) {
  const value = toDateInputValue(date)
  if (!value) return ''

  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export function formatMonth(isoMonth) {
  const [year, month] = isoMonth.split('-')
  return new Date(year, month - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

export function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()
}

export function getDaysRemaining(deadline) {
  if (!deadline) return null
  return Math.ceil((new Date(deadline) - new Date()) / 86400000)
}

export function relativeTime(date) {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'agora'
  if (mins < 60) return `${mins}min atrás`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h atrás`
  const days = Math.floor(hrs / 24)
  return `${days}d atrás`
}
