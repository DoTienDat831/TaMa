export function toLocalDateTimeInputValue(value?: string | Date | null): string {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return currentLocalDateTimeInputValue()
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return shifted.toISOString().slice(0, 16)
}

export function currentLocalDateTimeInputValue(): string {
  const now = new Date()
  const shifted = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return shifted.toISOString().slice(0, 16)
}

export function addHoursLocalDateTimeInputValue(base: Date, hours: number): string {
  const next = new Date(base.getTime() + hours * 3_600_000)
  return toLocalDateTimeInputValue(next)
}

export function getUserInitials(fullName?: string | null): string {
  if (!fullName || !fullName.trim()) return 'U'
  return fullName
    .trim()
    .split(/\s+/)
    .map(part => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U'
}
