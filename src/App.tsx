import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import type { Session } from '@supabase/supabase-js'

import { supabase } from './lib/supabase'

type ViewMode = 'month' | 'week'

type Routine = {
  id: string
  name: string
  category: string
  color: string
  monthlyGoal: number
  current: number
  accent: string
  completed: boolean
}

type EventItem = {
  id: string
  title: string
  date: string
  endDate?: string
  start: string
  end: string
  color: string
  category?: string
  location?: string
  description?: string
}

type RoutineRecord = {
  id: string
  user_id: string
  name: string
  category_name: string | null
  color: string
  monthly_goal: number
  created_at: string
  updated_at: string
}

type EventRecord = {
  id: string
  user_id: string
  title: string
  location: string | null
  description: string | null
  start_date: string
  end_date: string | null
  start_time: string | null
  end_time: string | null
  is_routine_event: boolean
  created_at: string
  updated_at: string
}

const pastelPalette = ['#dbeafe', '#dcfce7', '#fef3c7', '#f3e8ff', '#ffe4e6', '#e0e7ff', '#d1fae5', '#fce7f3', '#f5f3ff', '#e2e8f0']

const initialRoutines: Routine[] = [
  { id: 'local-routine-1', name: '영어 공부', category: '영어', color: '#dbeafe', monthlyGoal: 12, current: 7, accent: '#8ab2e4', completed: true },
  { id: 'local-routine-2', name: '운동', category: '운동', color: '#dcfce7', monthlyGoal: 10, current: 6, accent: '#7bbd88', completed: true },
  { id: 'local-routine-3', name: '독서', category: '독서', color: '#fef3c7', monthlyGoal: 8, current: 4, accent: '#d9b768', completed: false },
  { id: 'local-routine-4', name: '요가', category: '요가', color: '#f3e8ff', monthlyGoal: 8, current: 3, accent: '#a98ad8', completed: true },
]

const initialEvents: EventItem[] = [
  { id: 'local-event-1', title: '영어 공부', date: '2026-08-05', endDate: '2026-08-05', start: '09:00', end: '09:45', color: '#dbeafe', category: '영어' },
  { id: 'local-event-2', title: '운동', date: '2026-08-07', endDate: '2026-08-07', start: '18:30', end: '19:30', color: '#dcfce7', category: '운동' },
  { id: 'local-event-3', title: '디자인 회의', date: '2026-08-12', endDate: '2026-08-12', start: '14:00', end: '15:00', color: '#ffe4e6', category: '회의' },
  { id: 'local-event-4', title: '독서', date: '2026-08-18', endDate: '2026-08-18', start: '20:00', end: '20:45', color: '#fef3c7', category: '독서' },
  { id: 'local-event-5', title: '요가', date: '2026-08-24', endDate: '2026-08-24', start: '07:00', end: '07:45', color: '#f3e8ff', category: '요가' },
  { id: 'local-event-6', title: '계획 세우기', date: '2026-08-30', endDate: '2026-08-30', start: '10:00', end: '11:00', color: '#e0e7ff', category: '계획' },
]

const weekdayLabels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const hours = Array.from({ length: 24 }, (_, index) => index)
const timeOptions = Array.from({ length: 24 * 4 }, (_, index) => {
  const hour = Math.floor(index / 4)
  const minute = (index % 4) * 15
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
})

const hasSupabaseConfig = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

function normalizeEmail(value: string) {
  return value.trim().toLowerCase()
}

function createClientId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDaysToDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function addMinutesToTime(time: string, minutes: number) {
  const [hour, minute] = time.split(':').map(Number)
  const totalMinutes = hour * 60 + minute + minutes
  const nextHour = Math.floor(totalMinutes / 60) % 24
  const nextMinute = totalMinutes % 60
  return `${String(nextHour).padStart(2, '0')}:${String(nextMinute).padStart(2, '0')}`
}

function formatMinutesAsTime(totalMinutes: number) {
  const hour = Math.floor(totalMinutes / 60) % 24
  const minute = totalMinutes % 60
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function formatMonth(date: Date): string {
  return new Intl.DateTimeFormat('ko-KR', { month: 'long', year: 'numeric' }).format(date)
}

function formatWeekRange(date: Date): string {
  const start = getWeekStart(date)
  const end = new Date(start)
  end.setDate(start.getDate() + 6)

  const sameMonth = start.getMonth() === end.getMonth()
  if (sameMonth) {
    return `${new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long' }).format(start)} ${start.getDate()}-${end.getDate()}일`
  }

  return `${new Intl.DateTimeFormat('ko-KR', { month: 'short' }).format(start)} ${start.getDate()}일 - ${new Intl.DateTimeFormat('ko-KR', { month: 'short' }).format(end)} ${end.getDate()}일`
}

function getWeekStart(date: Date): Date {
  const start = new Date(date)
  const day = start.getDay()
  start.setDate(start.getDate() - day)
  start.setHours(0, 0, 0, 0)
  return start
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function getCalendarDays(monthDate: Date) {
  const firstDay = startOfMonth(monthDate)
  const startOffset = firstDay.getDay()
  const gridStart = new Date(firstDay)
  gridStart.setDate(firstDay.getDate() - startOffset)

  const days: Date[] = []
  for (let i = 0; i < 42; i += 1) {
    const next = new Date(gridStart)
    next.setDate(gridStart.getDate() + i)
    days.push(next)
  }
  return days
}

function getWeekDays(date: Date): Date[] {
  const start = getWeekStart(date)
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(start)
    next.setDate(start.getDate() + index)
    return next
  })
}

function getEventTimeRange(event: EventItem) {
  const [startHour, startMinute] = event.start.split(':').map(Number)
  const [endHour, endMinute] = event.end.split(':').map(Number)

  const startMinutes = startHour * 60 + startMinute
  const endMinutes = endHour * 60 + endMinute
  return { startMinutes, endMinutes }
}

function getEventDurationMinutes(event: EventItem) {
  const startDate = new Date(`${event.date}T12:00:00`)
  const endDate = new Date(`${event.endDate ?? event.date}T12:00:00`)
  const { startMinutes, endMinutes } = getEventTimeRange(event)
  return Math.max(30, Math.round((endDate.getTime() - startDate.getTime()) / 60000) + endMinutes - startMinutes)
}

function getWeekEventBlockStyle(event: EventItem, previewEnd?: string) {
  const { startMinutes, endMinutes } = getEventTimeRange(event)
  const resolvedEndMinutes = previewEnd ? getEventTimeRange({ ...event, end: previewEnd }).endMinutes : endMinutes
  const durationMinutes = Math.max(30, resolvedEndMinutes - startMinutes)
  const rowHeight = 68
  return {
    backgroundColor: event.color,
    borderLeft: `3px solid ${event.color}`,
    top: `${(startMinutes / 60) * rowHeight + 2}px`,
    height: `${Math.max((durationMinutes / 60) * rowHeight - 4, 30)}px`,
    left: '4px',
    right: '4px',
    zIndex: 10,
  }
}

function isSameCalendarMonth(date: Date, target: Date): boolean {
  return date.getMonth() === target.getMonth() && date.getFullYear() === target.getFullYear()
}

function stripEmpty(value: string) {
  return value.trim()
}

function App() {
  const [selectedDate, setSelectedDate] = useState(new Date('2026-08-15T12:00:00'))
  const [view, setView] = useState<ViewMode>('month')
  const [events, setEvents] = useState<EventItem[]>(initialEvents)
  const [routines, setRoutines] = useState<Routine[]>(initialRoutines)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showEventForm, setShowEventForm] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [weekDragStart, setWeekDragStart] = useState<{ dayKey: string; hour: number } | null>(null)
  const [weekDragEnd, setWeekDragEnd] = useState<{ dayKey: string; hour: number } | null>(null)
  const [weekSelection, setWeekSelection] = useState<{ dayKey: string; startSlot: number; endSlot: number } | null>(null)
  const [weekResize, setWeekResize] = useState<{ eventId: string; dayKey: string; startSlot: number } | null>(null)
  const [weekDragPreview, setWeekDragPreview] = useState<{ eventId: string; dayKey: string; start: string; end: string } | null>(null)
  const [weekRoutinePreview, setWeekRoutinePreview] = useState<{ routineId: string; dayKey: string; start: string; end: string } | null>(null)
  const [draggedEventId, setDraggedEventId] = useState<string | null>(null)
  const draggingEventId = useRef<string | null>(null)
  const draggingRoutineId = useRef<string | null>(null)
  const lastResizeEndSlot = useRef<number | null>(null)
  const resizeIntent = useRef(false)
  const suppressResizeClick = useRef(false)
  const resizePreviewEndSlot = useRef<number | null>(null)
  const [resizePreviewEnd, setResizePreviewEnd] = useState<string | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [newRoutine, setNewRoutine] = useState({
    name: '',
    category: '',
    color: pastelPalette[0],
    monthlyGoal: 4,
  })
  const [routinePanelName, setRoutinePanelName] = useState('Panel')
  const [draggedRoutineId, setDraggedRoutineId] = useState<string | null>(null)
  const routinePressTimer = useRef<number | null>(null)
  const [eventDraft, setEventDraft] = useState({
    title: '',
    date: toDateKey(new Date()),
    endDate: toDateKey(new Date()),
    start: '09:00',
    end: '10:00',
    location: '',
    description: '',
    color: pastelPalette[0],
  })

  useEffect(() => {
    const loadSession = async () => {
      const { data } = await supabase.auth.getSession()
      setSession(data.session)
    }

    void loadSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const loadUserData = async () => {
      if (!session?.user.id) {
        setRoutines(initialRoutines)
        setEvents(initialEvents)
        return
      }

      const [routineResult, completionResult, eventResult] = await Promise.all([
        supabase.from('routines').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }),
        supabase.from('routine_completions').select('*').eq('user_id', session.user.id),
        supabase.from('events').select('*').eq('user_id', session.user.id).order('start_date', { ascending: true }),
      ])

      const currentMonth = new Date()
      const completionCounts = new Map<string, number>()

      for (const completion of completionResult.data ?? []) {
        const completedDate = new Date(completion.completed_date)
        if (Number.isNaN(completedDate.getTime())) {
          continue
        }

        if (completedDate.getFullYear() === currentMonth.getFullYear() && completedDate.getMonth() === currentMonth.getMonth()) {
          completionCounts.set(completion.routine_id, (completionCounts.get(completion.routine_id) ?? 0) + 1)
        }
      }

      const loadedRoutines: Routine[] = (routineResult.data ?? []).map((row: RoutineRecord) => {
        const current = completionCounts.get(row.id) ?? 0
        const monthlyGoal = Number(row.monthly_goal ?? 4)
        const completed = current >= monthlyGoal

        return {
          id: row.id,
          name: row.name,
          category: row.category_name || row.name.slice(0, 2).toUpperCase(),
          color: row.color || pastelPalette[0],
          monthlyGoal,
          current,
          accent: row.color || pastelPalette[0],
          completed,
        }
      })

      const loadedEvents: EventItem[] = (eventResult.data ?? []).map((row: EventRecord) => ({
        id: row.id,
        title: row.title,
        date: row.start_date,
        endDate: row.end_date ?? row.start_date,
        start: row.start_time ?? '09:00',
        end: row.end_time ?? '10:00',
        color: pastelPalette[0],
        category: row.title.slice(0, 2).toUpperCase(),
        location: row.location ?? undefined,
        description: row.description ?? undefined,
      }))

      setRoutines(loadedRoutines.length > 0 ? loadedRoutines : initialRoutines)
      setEvents(loadedEvents.length > 0 ? loadedEvents : initialEvents)
    }

    void loadUserData()
  }, [session])

  const calendarDays = useMemo(() => getCalendarDays(selectedDate), [selectedDate])
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate])

  const handleNavigation = (direction: 'prev' | 'next') => {
    const step = view === 'month' ? 1 : 7
    const delta = direction === 'prev' ? -step : step
    setSelectedDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + delta))
  }

  const goToToday = () => {
    setSelectedDate(new Date())
  }

  const handleAuthSubmit = async () => {
    if (!hasSupabaseConfig) {
      setAuthMessage('Supabase 환경 변수가 아직 설정되지 않았습니다. .env에 VITE_SUPABASE_URL과 VITE_SUPABASE_ANON_KEY를 넣어주세요.')
      return
    }

    const email = normalizeEmail(authEmail)
    const password = authPassword.trim()

    if (!email) {
      setAuthMessage('이메일을 입력해주세요.')
      return
    }

    if (!password) {
      setAuthMessage('비밀번호를 입력해주세요.')
      return
    }

    setAuthLoading(true)
    setAuthMessage('')

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    setAuthLoading(false)

    if (error) {
      setAuthMessage(error.message)
      return
    }

    setSession(data.session)
    setAuthMessage('로그인되었습니다.')
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    setSession(null)
  }

  const addRoutineToCalendar = (date: Date, routine: Routine, startTime = '09:00') => {
    const localEvent: EventItem = {
      id: createClientId('local-event'),
      title: routine.name,
      date: toDateKey(date),
      endDate: toDateKey(date),
      start: startTime,
      end: addMinutesToTime(startTime, 60),
      color: routine.color,
      category: routine.category,
    }

    if (!session?.user.id) {
      setEvents((current) => [localEvent, ...current])
      return
    }

    supabase.from('events').insert({
      user_id: session.user.id,
      title: routine.name,
      start_date: toDateKey(date),
      start_time: startTime,
      end_time: addMinutesToTime(startTime, 60),
      end_date: toDateKey(date),
      location: null,
      description: null,
      is_routine_event: true,
    }).select('*').then(({ data, error }) => {
      if (error) {
        setEvents((current) => [localEvent, ...current])
        return
      }

      const savedEvent = data?.[0] as EventRecord | undefined
      if (savedEvent) {
        setEvents((current) => [{
          id: savedEvent.id,
          title: savedEvent.title,
          date: savedEvent.start_date,
          start: savedEvent.start_time ?? startTime,
          end: savedEvent.end_time ?? addMinutesToTime(startTime, 60),
          color: routine.color,
          category: routine.category,
          location: savedEvent.location ?? undefined,
          description: savedEvent.description ?? undefined,
        }, ...current])
      }
    })
  }

  const moveEventToDate = async (eventId: string, targetDate: Date, startTime?: string) => {
    const target = events.find((event) => event.id === eventId)
    if (!target) return

    const durationMinutes = getEventDurationMinutes(target)
    const nextDate = toDateKey(targetDate)
    const nextStartTime = startTime ?? target.start
    const [nextHour, nextMinute] = nextStartTime.split(':').map(Number)
    const nextEndTotalMinutes = nextHour * 60 + nextMinute + durationMinutes
    const nextEndDate = addDaysToDateKey(nextDate, Math.floor(nextEndTotalMinutes / 1440))
    const nextEndTime = formatMinutesAsTime(nextEndTotalMinutes)

    setEvents((current) => current.map((event) => event.id === eventId
      ? { ...event, date: nextDate, endDate: nextEndDate, start: nextStartTime, end: nextEndTime }
      : event))

    if (session?.user.id && !eventId.startsWith('local-')) {
      await supabase.from('events')
        .update({ start_date: nextDate, end_date: nextEndDate, start_time: nextStartTime, end_time: nextEndTime })
        .eq('id', eventId)
        .eq('user_id', session.user.id)
    }
  }

  const getDroppedWeekStartTime = (event: DragEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const quarter = Math.min(3, Math.floor(((event.clientY - bounds.top) / bounds.height) * 4))
    const hour = Number(event.currentTarget.dataset.hour)
    return formatMinutesAsTime(hour * 60 + quarter * 15)
  }

  const updateWeekDragPreview = (event: DragEvent<HTMLDivElement>, day: Date) => {
    const eventId = draggingEventId.current
    const start = getDroppedWeekStartTime(event)
    const [hour, minute] = start.split(':').map(Number)
    if (eventId) {
      const target = events.find((item) => item.id === eventId)
      if (!target) return
      const end = formatMinutesAsTime(hour * 60 + minute + getEventDurationMinutes(target))
      setWeekDragPreview({ eventId, dayKey: toDateKey(day), start, end })
      setWeekRoutinePreview(null)
      return
    }

    const routineId = draggingRoutineId.current
    if (!routineId) return
    const routine = routines.find((item) => item.id === routineId)
    if (!routine) return
    setWeekRoutinePreview({ routineId, dayKey: toDateKey(day), start, end: formatMinutesAsTime(hour * 60 + minute + 30) })
    setWeekDragPreview(null)
  }

  const setRoutineProgress = async (routineId: string, nextCurrent: number) => {
    const target = routines.find((routine) => routine.id === routineId)
    if (!target) return

    const clampedCurrent = Math.max(0, Math.min(target.monthlyGoal, nextCurrent))
    if (clampedCurrent === target.current) return

    setRoutines((current) => current.map((routine) => routine.id === routineId
      ? { ...routine, current: clampedCurrent, completed: clampedCurrent >= routine.monthlyGoal }
      : routine))

    if (!session?.user.id) return

    const today = toDateKey(new Date())
    if (clampedCurrent < target.current) {
      const { data } = await supabase.from('routine_completions').select('id').eq('user_id', session.user.id).eq('routine_id', routineId).eq('completed_date', today)
      if (data?.[0]) await supabase.from('routine_completions').delete().eq('id', data[0].id)
    } else {
      await supabase.from('routine_completions').insert({ user_id: session.user.id, routine_id: routineId, completed_date: today })
    }
  }

  const startRoutineLongPress = (routineId: string) => {
    routinePressTimer.current = window.setTimeout(() => {
      if (window.confirm('이 루틴을 삭제하시겠습니까?')) {
        void deleteRoutine(routineId)
      }
    }, 650)
  }

  const cancelRoutineLongPress = () => {
    if (routinePressTimer.current !== null) {
      window.clearTimeout(routinePressTimer.current)
      routinePressTimer.current = null
    }
  }

  const deleteRoutine = async (routineId: string) => {
    setRoutines((current) => current.filter((routine) => routine.id !== routineId))

    if (!session?.user.id) return

    await supabase.from('routines').delete().eq('id', routineId).eq('user_id', session.user.id)
  }

  const handleAddRoutine = async () => {
    const name = stripEmpty(newRoutine.name)
    const category = stripEmpty(newRoutine.category || name.slice(0, 2).toUpperCase())

    if (!name) return

    const created: Routine = {
      id: createClientId('routine'),
      name,
      category: category || 'NEW',
      color: newRoutine.color,
      monthlyGoal: Math.max(1, Number(newRoutine.monthlyGoal) || 4),
      current: 0,
      accent: newRoutine.color,
      completed: false,
    }

    if (!session?.user.id) {
      setRoutines((current) => [created, ...current])
      setNewRoutine({ name: '', category: '', color: pastelPalette[0], monthlyGoal: 4 })
      setShowAddForm(false)
      return
    }

    const { data, error } = await supabase.from('routines').insert({
      user_id: session.user.id,
      name,
      category_name: category || 'NEW',
      color: newRoutine.color,
      monthly_goal: created.monthlyGoal,
    }).select('*').single()

    if (error || !data) {
      setRoutines((current) => [created, ...current])
      setNewRoutine({ name: '', category: '', color: pastelPalette[0], monthlyGoal: 4 })
      setShowAddForm(false)
      return
    }

    setRoutines((current) => [{
      id: data.id,
      name: data.name,
      category: data.category_name || data.name.slice(0, 2).toUpperCase(),
      color: data.color,
      monthlyGoal: Number(data.monthly_goal ?? 4),
      current: 0,
      accent: data.color,
      completed: false,
    }, ...current])
    setNewRoutine({ name: '', category: '', color: pastelPalette[0], monthlyGoal: 4 })
    setShowAddForm(false)
  }

  const openNewEventForm = (date: Date = selectedDate, start = '09:00', end = '09:30', endDate = toDateKey(date)) => {
    setSelectedDate(date)
    setWeekSelection(null)
    setEditingEventId(null)
    setEventDraft({
      title: '',
      date: toDateKey(date),
      endDate,
      start,
      end,
      location: '',
      description: '',
      color: pastelPalette[0],
    })
    setShowEventForm(true)
  }

  const getWeekSlot = (event: MouseEvent<HTMLDivElement>, hour: number) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const isSecondHalf = event.clientY - bounds.top >= bounds.height / 2
    return hour * 2 + (isSecondHalf ? 1 : 0)
  }

  const getWeekQuarterSlot = (event: MouseEvent<HTMLDivElement>, hour: number) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const quarter = Math.min(3, Math.floor(((event.clientY - bounds.top) / bounds.height) * 4))
    return hour * 4 + quarter
  }

  const handleWeekCellMouseDown = (day: Date, slot: number) => {
    setWeekSelection(null)
    const selection = { dayKey: toDateKey(day), hour: slot }
    setWeekDragStart(selection)
    setWeekDragEnd(selection)
  }

  const handleWeekCellMouseEnter = (day: Date, slot: number, quarterSlot = slot) => {
    if (weekResize?.dayKey === toDateKey(day)) {
      const nextEndSlot = Math.max(weekResize.startSlot + 1, quarterSlot + 1)
      if (lastResizeEndSlot.current === nextEndSlot) return
      lastResizeEndSlot.current = nextEndSlot
      resizePreviewEndSlot.current = nextEndSlot
      setResizePreviewEnd(formatMinutesAsTime(nextEndSlot * 15))
      return
    }

    if (weekDragStart?.dayKey === toDateKey(day)) {
      setWeekDragEnd({ dayKey: toDateKey(day), hour: slot })
    }
  }

  const handleWeekCellMouseUp = (day: Date, slot: number) => {
    if (weekResize) {
      finishWeekResize()
      return
    }

    if (!weekDragStart || weekDragStart.dayKey !== toDateKey(day)) {
      setWeekDragStart(null)
      setWeekDragEnd(null)
      return
    }

    const firstSlot = Math.min(weekDragStart.hour, slot)
    const lastSlot = Math.max(weekDragStart.hour, slot)
    openNewEventForm(day, formatMinutesAsTime(firstSlot * 30), formatMinutesAsTime((lastSlot + 1) * 30))
    setWeekSelection({ dayKey: toDateKey(day), startSlot: firstSlot, endSlot: lastSlot + 1 })
    setWeekDragStart(null)
    setWeekDragEnd(null)
  }

  const startWeekEventResize = (event: EventItem) => {
    const { startMinutes, endMinutes } = getEventTimeRange(event)
    resizeIntent.current = true
    lastResizeEndSlot.current = null
    resizePreviewEndSlot.current = Math.ceil(endMinutes / 15)
    setResizePreviewEnd(event.end)
    setWeekResize({ eventId: event.id, dayKey: event.date, startSlot: Math.floor(startMinutes / 15) })
  }

  const finishWeekResize = () => {
    const resizedEvent = weekResize && events.find((event) => event.id === weekResize.eventId)
    const nextEnd = resizedEvent && resizePreviewEndSlot.current !== null
      ? formatMinutesAsTime(resizePreviewEndSlot.current * 15)
      : resizedEvent?.end
    if (resizedEvent && nextEnd) {
      setEvents((current) => current.map((event) => event.id === resizedEvent.id ? { ...event, end: nextEnd } : event))
      if (session?.user.id && !resizedEvent.id.startsWith('local-')) {
        void supabase.from('events').update({ end_time: nextEnd }).eq('id', resizedEvent.id).eq('user_id', session.user.id)
      }
    }
    lastResizeEndSlot.current = null
    resizePreviewEndSlot.current = null
    setResizePreviewEnd(null)
    resizeIntent.current = false
    suppressResizeClick.current = true
    setWeekResize(null)
  }

  useEffect(() => {
    if (!weekResize) return

    const handleWindowPointerMove = (pointerEvent: globalThis.PointerEvent) => {
      if (pointerEvent.buttons !== 1) {
        finishWeekResize()
        return
      }

      const target = document.elementsFromPoint(pointerEvent.clientX, pointerEvent.clientY)
        .map((element) => element.closest('[data-week-cell]'))
        .find((cell): cell is HTMLElement => cell !== null) ?? null
      if (!target || target.dataset.dayKey !== weekResize.dayKey) return

      const hour = Number(target.dataset.hour)
      const bounds = target.getBoundingClientRect()
      const quarter = Math.min(3, Math.floor(((pointerEvent.clientY - bounds.top) / bounds.height) * 4))
      const nextEndSlot = Math.max(weekResize.startSlot + 1, hour * 4 + quarter + 1)
      if (lastResizeEndSlot.current === nextEndSlot) return
      lastResizeEndSlot.current = nextEndSlot
      resizePreviewEndSlot.current = nextEndSlot
      setResizePreviewEnd(formatMinutesAsTime(nextEndSlot * 15))
    }

    const handleWindowPointerUp = () => {
      finishWeekResize()
    }

    window.addEventListener('pointermove', handleWindowPointerMove)
    window.addEventListener('pointerup', handleWindowPointerUp)
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove)
      window.removeEventListener('pointerup', handleWindowPointerUp)
    }
  }, [events, session, weekResize])

  const openEventEditor = (event: EventItem) => {
    setEditingEventId(event.id)
    setEventDraft({
      title: event.title,
      date: event.date,
      endDate: event.endDate ?? event.date,
      start: event.start,
      end: event.end,
      location: event.location ?? '',
      description: event.description ?? '',
      color: event.color,
    })
    setShowEventForm(true)
  }

  const saveEvent = async () => {
    const title = stripEmpty(eventDraft.title)
    if (!title) return

    const payload = {
      title,
      date: eventDraft.date,
      endDate: eventDraft.endDate,
      start: eventDraft.start,
      end: eventDraft.end,
      location: stripEmpty(eventDraft.location),
      description: stripEmpty(eventDraft.description),
      color: eventDraft.color,
    }

    if (!session?.user.id) {
      const localEvent: EventItem = {
        id: editingEventId ?? createClientId('local-event'),
        ...payload,
        category: payload.title.slice(0, 2).toUpperCase(),
      }

      if (editingEventId) {
        setEvents((current) => current.map((event) => event.id === editingEventId ? localEvent : event))
      } else {
        setEvents((current) => [localEvent, ...current])
      }

      setShowEventForm(false)
      setEditingEventId(null)
      setWeekSelection(null)
      setEventDraft({
        title: '',
        date: toDateKey(selectedDate),
        endDate: toDateKey(selectedDate),
        start: '09:00',
        end: '10:00',
        location: '',
        description: '',
        color: pastelPalette[0],
      })
      return
    }

    const values = {
      user_id: session.user.id,
      title: payload.title,
      location: payload.location || null,
      description: payload.description || null,
      start_date: payload.date,
      end_date: payload.endDate,
      start_time: payload.start,
      end_time: payload.end,
      is_routine_event: false,
    }

    if (editingEventId !== null) {
      const { data, error } = await supabase.from('events').update(values).eq('id', editingEventId).eq('user_id', session.user.id).select('*').single()

      if (!error && data) {
        setEvents((current) => current.map((event) => event.id === editingEventId ? {
          id: data.id,
          title: data.title,
          date: data.start_date,
          endDate: data.end_date ?? data.start_date,
          start: data.start_time ?? '09:00',
          end: data.end_time ?? '10:00',
          color: payload.color,
          category: data.title.slice(0, 2).toUpperCase(),
          location: data.location ?? undefined,
          description: data.description ?? undefined,
        } : event))
      }
    } else {
      const { data, error } = await supabase.from('events').insert(values).select('*').single()

      if (!error && data) {
        setEvents((current) => [{
          id: data.id,
          title: data.title,
          date: data.start_date,
          endDate: data.end_date ?? data.start_date,
          start: data.start_time ?? '09:00',
          end: data.end_time ?? '10:00',
          color: payload.color,
          category: data.title.slice(0, 2).toUpperCase(),
          location: data.location ?? undefined,
          description: data.description ?? undefined,
        }, ...current])
      }
    }

    setShowEventForm(false)
    setEditingEventId(null)
    setWeekSelection(null)
    setEventDraft({
      title: '',
      date: toDateKey(selectedDate),
      endDate: toDateKey(selectedDate),
      start: '09:00',
      end: '10:00',
      location: '',
      description: '',
      color: pastelPalette[0],
    })
  }

  const deleteEvent = async (eventId: string) => {
    setEvents((current) => current.filter((event) => event.id !== eventId))

    if (session?.user.id) {
      await supabase.from('events').delete().eq('id', eventId).eq('user_id', session.user.id)
    }

    setShowEventForm(false)
    setEditingEventId(null)
  }

  const currentHeaderLabel = view === 'month' ? formatMonth(selectedDate) : formatWeekRange(selectedDate)
  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6fb] p-6">
        <div className="w-full max-w-md rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">ZIN PLANNER</p>
          <h1 className="mt-3 text-3xl font-semibold text-slate-800">로그인</h1>
          <p className="mt-2 text-sm text-slate-500">등록된 계정으로 로그인해주세요.</p>

          <div className="mt-6 space-y-3">
            <input
              type="email"
              value={authEmail}
              onChange={(event) => setAuthEmail(event.target.value)}
              placeholder="이메일 주소"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none placeholder:text-slate-400"
            />

            <input
              type="password"
              value={authPassword}
              onChange={(event) => setAuthPassword(event.target.value)}
              placeholder="비밀번호"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none placeholder:text-slate-400"
            />

            <button
              type="button"
              onClick={handleAuthSubmit}
              disabled={authLoading}
              className="w-full rounded-xl bg-slate-800 px-4 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {authLoading ? '처리 중...' : '로그인'}
            </button>
          </div>

          {!hasSupabaseConfig && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
              Supabase 환경 변수가 아직 없습니다. .env 파일에 VITE_SUPABASE_URL과 VITE_SUPABASE_ANON_KEY를 설정하면 실제 로그인이 동작합니다.
            </div>
          )}

          {authMessage && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600">
              {authMessage}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f4f6fb] p-4 md:p-6">
      <div className="mx-auto max-w-[1500px] rounded-[28px] border border-slate-200 bg-white/80 p-4 backdrop-blur-sm md:p-6">
        <header className="mb-5 grid gap-4 border-b border-slate-200 pb-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">ZIN PLANNER</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
              {(['month', 'week'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    if (mode === 'week') {
                      setSelectedDate(new Date())
                    }
                    setView(mode)
                  }}
                  className={[
                    'rounded-full px-3 py-1.5 text-sm font-medium transition',
                    view === mode ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700',
                  ].join(' ')}
                >
                  {mode === 'month' ? '월간' : '주간'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={goToToday}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              오늘
            </button>

            <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1">
              <button type="button" onClick={() => handleNavigation('prev')} className="rounded-full px-2.5 py-1.5 text-slate-600 hover:bg-slate-100">←</button>
              <span className="min-w-[200px] px-2 text-center text-sm font-semibold text-slate-700">{currentHeaderLabel}</span>
              <button type="button" onClick={() => handleNavigation('next')} className="rounded-full px-2.5 py-1.5 text-slate-600 hover:bg-slate-100">→</button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              로그아웃
            </button>
          </div>
        </header>

        <h1 className="mb-4 px-1 text-center text-2xl font-semibold text-slate-800 md:text-[2rem]">CALENDAR</h1>

        <div className="flex flex-col gap-5 xl:flex-row">
            <main className="flex-1 overflow-hidden rounded-[24px] border border-slate-200 bg-white">
              {view === 'month' ? (
                <>
                  <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80">
                    {weekdayLabels.map((label, index) => (
                      <div key={label} className={[
                        'px-3 py-3 text-center text-xs font-semibold uppercase tracking-[0.12em]',
                        index === 0 ? 'text-red-500' : index === 6 ? 'text-blue-500' : 'text-slate-500',
                      ].join(' ')}>
                        {label}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7">
                    {calendarDays.map((date) => {
                      const isCurrentMonth = isSameCalendarMonth(date, selectedDate)
                      const isToday = toDateKey(date) === toDateKey(new Date())
                      const dayEvents = events.filter((event) => event.date === toDateKey(date))

                      return (
                        <div
                          key={toDateKey(date)}
                          onClick={() => openNewEventForm(date)}
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault()
                            const routineId = event.dataTransfer.getData('routine-id')
                            const eventId = event.dataTransfer.getData('event-id')
                            const match = routines.find((item) => item.id === routineId)
                            if (match) {
                              addRoutineToCalendar(date, match)
                            } else if (eventId) {
                              void moveEventToDate(eventId, date)
                            }
                          }}
                          className={[
                            'min-h-[124px] cursor-pointer border-b border-r border-slate-200 p-2 transition md:min-h-[160px]',
                            !isCurrentMonth ? 'bg-slate-50/60 text-slate-300' : 'bg-white text-slate-700',
                            isToday ? 'ring-inset ring-1 ring-[#8aaee8]' : '',
                          ].join(' ')}
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <span
                              className={[
                                'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold',
                                isToday ? 'bg-[#dfeafc]' : '',
                                date.getDay() === 0 ? 'text-red-500' : date.getDay() === 6 ? 'text-blue-500' : isToday ? 'text-slate-800' : 'text-inherit',
                              ].join(' ')}
                            >
                              {date.getDate()}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {dayEvents.slice(0, 3).map((event) => (
                              <button
                                key={event.id}
                                type="button"
                                draggable
                                onDragStart={(dragEvent) => {
                                  dragEvent.dataTransfer.effectAllowed = 'move'
                                  dragEvent.dataTransfer.setData('event-id', event.id)
                                }}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openEventEditor(event)
                                }}
                                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[10px] font-medium text-slate-700"
                                style={{ backgroundColor: event.color, borderLeft: `3px solid ${event.color}` }}
                              >
                                <span className="inline-block h-2 w-2 rounded-full bg-white/80" />
                                <span className="truncate">{event.title}</span>
                              </button>
                            ))}
                            {dayEvents.length > 3 && (
                              <div className="px-1 text-[10px] font-medium text-slate-500">+{dayEvents.length - 3} more</div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[880px]">
                    <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/80">
                      <div className="border-r border-slate-200 px-2 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">시간</div>
                      {weekDays.map((day) => {
                        const key = toDateKey(day)
                        const isToday = key === toDateKey(new Date())
                        return (
                          <div key={key} className={['border-r border-slate-200 px-2 py-3 text-center', isToday ? 'bg-[#f2f6ff]' : ''].join(' ')}>
                            <div className={[
                              'text-[10px] uppercase tracking-[0.12em]',
                              day.getDay() === 0 ? 'text-red-500' : day.getDay() === 6 ? 'text-blue-500' : 'text-slate-400',
                            ].join(' ')}>{weekdayLabels[day.getDay()]}</div>
                            <div className={[
                              'mt-1 text-sm font-semibold',
                              isToday ? 'text-slate-800' : day.getDay() === 0 ? 'text-red-500' : day.getDay() === 6 ? 'text-blue-500' : 'text-slate-600',
                            ].join(' ')}>{day.getDate()}</div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="relative max-h-[720px] overflow-y-auto">
                      {hours.map((hour) => (
                        <div key={hour} className="grid h-[68px] grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 last:border-b-0">
                          <div className="border-r border-slate-200 bg-slate-50/60 px-2 py-2 text-[10px] text-slate-400">{String(hour).padStart(2, '0')}:00</div>
                          {weekDays.map((day) => {
                            const dayKey = toDateKey(day)
                            const cellStartSlot = hour * 2
                            const cellEndSlot = cellStartSlot + 2
                            const activeStartSlot = weekSelection?.dayKey === dayKey
                              ? weekSelection.startSlot
                              : weekDragStart?.dayKey === dayKey && weekDragEnd?.dayKey === dayKey
                                ? Math.min(weekDragStart.hour, weekDragEnd.hour)
                                : null
                            const activeEndSlot = weekSelection?.dayKey === dayKey
                              ? weekSelection.endSlot
                              : weekDragStart?.dayKey === dayKey && weekDragEnd?.dayKey === dayKey
                                ? Math.max(weekDragStart.hour, weekDragEnd.hour) + 1
                                : null
                            const selectionStartSlot = activeStartSlot === null ? null : Math.max(cellStartSlot, activeStartSlot)
                            const selectionEndSlot = activeEndSlot === null ? null : Math.min(cellEndSlot, activeEndSlot)
                            const hasSelection = selectionStartSlot !== null && selectionEndSlot !== null && selectionStartSlot < selectionEndSlot
                            return (
                              <div
                                key={`${dayKey}-${hour}`}
                                data-week-cell
                                data-day-key={dayKey}
                                data-hour={hour}
                                onMouseDown={(mouseEvent) => handleWeekCellMouseDown(day, getWeekSlot(mouseEvent, hour))}
                                onMouseEnter={(mouseEvent) => handleWeekCellMouseEnter(day, getWeekSlot(mouseEvent, hour), getWeekQuarterSlot(mouseEvent, hour))}
                                onMouseUp={(mouseEvent) => handleWeekCellMouseUp(day, getWeekSlot(mouseEvent, hour))}
                                onDragOver={(event) => {
                                  event.preventDefault()
                                  updateWeekDragPreview(event, day)
                                }}
                                onDrop={(event) => {
                                  event.preventDefault()
                                  const routineId = event.dataTransfer.getData('routine-id')
                                  const eventId = event.dataTransfer.getData('event-id')
                                  const match = routines.find((item) => item.id === routineId)
                                  if (match) {
                                    addRoutineToCalendar(day, match, formatMinutesAsTime(getWeekSlot(event, hour) * 30))
                                  } else if (eventId) {
                                    void moveEventToDate(eventId, day, getDroppedWeekStartTime(event))
                                  }
                                  draggingEventId.current = null
                                  draggingRoutineId.current = null
                                  setDraggedRoutineId(null)
                                  setDraggedEventId(null)
                                  setWeekDragPreview(null)
                                  setWeekRoutinePreview(null)
                                }}
                                className="relative h-[68px] select-none border-r border-slate-200 bg-white p-1"
                              >
                                {hasSelection && (
                                  <div
                                    className="pointer-events-none absolute inset-x-0 z-0 bg-[#dfeafc] ring-1 ring-inset ring-[#8aaee8]"
                                    style={{
                                      top: `${((selectionStartSlot - cellStartSlot) / 2) * 100}%`,
                                      height: `${((selectionEndSlot - selectionStartSlot) / 2) * 100}%`,
                                    }}
                                  />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      ))}
                      <div className="pointer-events-none absolute inset-x-0 top-0 grid h-[1632px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
                        <div />
                        {weekDays.map((day) => {
                          const dayKey = toDateKey(day)
                          const dayEvents = events.filter((event) => event.date === dayKey)
                          return (
                            <div key={dayKey} className="relative">
                              {dayEvents.map((event) => (
                                <div
                                  key={event.id}
                                  draggable={!weekResize || weekResize.eventId !== event.id}
                                  onPointerDown={() => {
                                    if (!weekResize) suppressResizeClick.current = false
                                  }}
                                  onDragStart={(dragEvent) => {
                                    if (resizeIntent.current) {
                                      dragEvent.preventDefault()
                                      return
                                    }
                                    dragEvent.dataTransfer.effectAllowed = 'move'
                                    dragEvent.dataTransfer.setData('event-id', event.id)
                                    draggingEventId.current = event.id
                                    draggingRoutineId.current = null
                                    setDraggedEventId(event.id)
                                  }}
                                  onDragEnd={() => {
                                    draggingEventId.current = null
                                    draggingRoutineId.current = null
                                    setDraggedEventId(null)
                                    setWeekDragPreview(null)
                                    setWeekRoutinePreview(null)
                                  }}
                                  onClick={() => {
                                    if (suppressResizeClick.current) {
                                      suppressResizeClick.current = false
                                      return
                                    }
                                    openEventEditor(event)
                                  }}
                                  className={[
                                    'pointer-events-auto absolute overflow-hidden rounded-lg px-2 py-1 text-[10px] font-medium text-slate-700',
                                    draggedEventId === event.id ? 'opacity-0' : '',
                                  ].join(' ')}
                                  style={getWeekEventBlockStyle(
                                    event,
                                    weekResize?.eventId === event.id ? resizePreviewEnd ?? undefined : undefined,
                                  )}
                                >
                                  <div className="font-semibold">{event.title}</div>
                                  <div className="text-[9px] opacity-80">{event.start} - {event.end}</div>
                                  <div
                                    className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
                                    onPointerDown={(pointerEvent) => {
                                      pointerEvent.preventDefault()
                                      pointerEvent.stopPropagation()
                                      pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId)
                                      startWeekEventResize(event)
                                    }}
                                    onDragStart={(dragEvent) => {
                                      dragEvent.preventDefault()
                                      dragEvent.stopPropagation()
                                    }}
                                    aria-label="일정 종료 시간 조절"
                                  />
                                </div>
                              ))}
                              {weekDragPreview?.dayKey === dayKey && (() => {
                                const previewEvent = events.find((event) => event.id === weekDragPreview.eventId)
                                if (!previewEvent) return null
                                return (
                                  <div
                                    className="pointer-events-none absolute overflow-hidden rounded-lg px-2 py-1 text-[10px] font-medium text-slate-700"
                                    style={getWeekEventBlockStyle({
                                      ...previewEvent,
                                      date: dayKey,
                                      start: weekDragPreview.start,
                                      end: weekDragPreview.end,
                                    })}
                                  >
                                    <div className="font-semibold">{previewEvent.title}</div>
                                    <div className="text-[9px] opacity-80">{weekDragPreview.start} - {weekDragPreview.end}</div>
                                  </div>
                                )
                              })()}
                              {weekRoutinePreview?.dayKey === dayKey && (() => {
                                const previewRoutine = routines.find((routine) => routine.id === weekRoutinePreview.routineId)
                                if (!previewRoutine) return null
                                return (
                                  <div
                                    className="pointer-events-none absolute overflow-hidden rounded-lg px-2 py-1 text-[10px] font-medium text-slate-700 opacity-60"
                                    style={getWeekEventBlockStyle({
                                      id: 'routine-preview',
                                      title: previewRoutine.name,
                                      date: dayKey,
                                      endDate: dayKey,
                                      start: weekRoutinePreview.start,
                                      end: weekRoutinePreview.end,
                                      color: previewRoutine.color,
                                      category: previewRoutine.category,
                                    })}
                                  >
                                    <div className="font-semibold">{previewRoutine.name}</div>
                                    <div className="text-[9px] opacity-80">{weekRoutinePreview.start} - {weekRoutinePreview.end}</div>
                                  </div>
                                )
                              })()}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </main>

            <aside className="w-full xl:max-w-[360px]">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">ROUTINE</p>
                    <input
                      value={routinePanelName}
                      onChange={(event) => setRoutinePanelName(event.target.value)}
                      aria-label="패널 이름"
                      className="mt-1 w-full max-w-[180px] bg-transparent text-lg font-semibold text-slate-800 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200"
                  >
                    + 추가
                  </button>
                </div>

                {showAddForm && (
                  <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 text-sm font-semibold text-slate-700">루틴 만들기</div>
                    <div className="space-y-2">
                      <input
                        value={newRoutine.name}
                        onChange={(event) => setNewRoutine((current) => ({ ...current, name: event.target.value }))}
                        placeholder="루틴 이름"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none ring-0 placeholder:text-slate-400"
                      />
                      <input
                        value={newRoutine.category}
                        onChange={(event) => setNewRoutine((current) => ({ ...current, category: event.target.value }))}
                        placeholder="분류"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none placeholder:text-slate-400"
                      />
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-500">월간 목표</span>
                        <input
                          type="number"
                          min={1}
                          value={newRoutine.monthlyGoal}
                          onChange={(event) => setNewRoutine((current) => ({ ...current, monthlyGoal: Number(event.target.value) || 1 }))}
                          className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-sm outline-none"
                        />
                        <span className="text-xs text-slate-500">회/일</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {pastelPalette.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setNewRoutine((current) => ({ ...current, color }))}
                            className={[
                              'h-7 w-7 rounded-full border-2 transition',
                              newRoutine.color === color ? 'border-slate-700' : 'border-white',
                            ].join(' ')}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void handleAddRoutine()} className="flex-1 rounded-xl bg-slate-800 px-3 py-2 text-sm font-medium text-white">저장</button>
                        <button type="button" onClick={() => setShowAddForm(false)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600">취소</button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {routines.map((routine) => (
                    <div
                      key={routine.id}
                      draggable
                      onPointerDown={() => startRoutineLongPress(routine.id)}
                      onPointerUp={cancelRoutineLongPress}
                      onPointerLeave={cancelRoutineLongPress}
                      onPointerCancel={cancelRoutineLongPress}
                      onDragStart={(event) => {
                        cancelRoutineLongPress()
                        event.dataTransfer.effectAllowed = 'copy'
                        event.dataTransfer.setData('routine-id', routine.id)
                        draggingRoutineId.current = routine.id
                        setDraggedRoutineId(routine.id)
                        draggingEventId.current = null
                        setWeekDragPreview(null)
                        setWeekRoutinePreview(null)
                      }}
                      onDragEnd={() => {
                        draggingRoutineId.current = null
                        setDraggedRoutineId(null)
                        setWeekRoutinePreview(null)
                      }}
                      className={[
                        'cursor-grab rounded-2xl border border-slate-200 bg-white p-3 active:cursor-grabbing',
                        draggedRoutineId === routine.id ? 'opacity-0' : '',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-slate-700" style={{ backgroundColor: routine.color }}>
                            {routine.category.slice(0, 2)}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-slate-800">{routine.name}</div>
                            <div className="text-[11px] uppercase tracking-[0.12em] text-slate-400">{routine.category}</div>
                          </div>
                        </div>

                        <span className="text-xs font-medium text-slate-500">{routine.current}/{routine.monthlyGoal}</span>
                      </div>

                      <div className="mt-2 flex min-h-7 items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-0.5">
                          {Array.from({ length: routine.monthlyGoal }, (_, index) => (
                            <button
                              key={`${routine.id}-heart-${index}`}
                              type="button"
                              onPointerDown={(event) => {
                                event.stopPropagation()
                                cancelRoutineLongPress()
                              }}
                              onClick={() => void setRoutineProgress(routine.id, index < routine.current ? index : index + 1)}
                              className="text-base leading-none transition hover:scale-110"
                              aria-label={`${routine.name} ${index + 1}번째 완료 표시`}
                            >
                              {index < routine.current ? '♥' : '♡'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
        </div>

        {showEventForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-[520px] rounded-[28px] border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-800">{editingEventId !== null ? '일정 수정' : '일정 추가'}</h3>
                <button type="button" onClick={() => { setShowEventForm(false); setWeekSelection(null) }} className="text-sm text-slate-500 hover:text-slate-700">닫기</button>
              </div>

              <div className="space-y-3">
                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-slate-500">일정 제목</span>
                  <input
                    value={eventDraft.title}
                    onChange={(event) => setEventDraft((current) => ({ ...current, title: event.target.value }))}
                    placeholder="일정 제목을 입력하세요"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-slate-500">시작 날짜</span>
                    <input
                      type="text"
                      value={eventDraft.date}
                      onChange={(event) => setEventDraft((current) => ({ ...current, date: event.target.value }))}
                      placeholder="연-월-일"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-slate-500">시작 시간</span>
                    <select
                      value={eventDraft.start}
                      onChange={(event) => setEventDraft((current) => ({ ...current, start: event.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                    >
                      {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-slate-500">종료 날짜</span>
                    <input
                      type="text"
                      value={eventDraft.endDate}
                      onChange={(event) => setEventDraft((current) => ({ ...current, endDate: event.target.value }))}
                      placeholder="연-월-일"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-slate-500">종료 시간</span>
                    <select
                      value={eventDraft.end}
                      onChange={(event) => setEventDraft((current) => ({ ...current, end: event.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                    >
                      {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-slate-500">설명</span>
                  <textarea
                    value={eventDraft.description}
                    onChange={(event) => setEventDraft((current) => ({ ...current, description: event.target.value }))}
                    rows={4}
                    placeholder="일정에 대한 설명을 입력하세요"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400"
                  />
                </label>

                <div>
                  <div className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">색상</div>
                  <div className="flex flex-wrap gap-2">
                    {pastelPalette.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setEventDraft((current) => ({ ...current, color }))}
                        className={[
                          'h-8 w-8 rounded-full border-2 transition',
                          eventDraft.color === color ? 'border-slate-700' : 'border-white',
                        ].join(' ')}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  {editingEventId !== null && (
                    <button type="button" onClick={() => void deleteEvent(editingEventId)} className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">
                      삭제
                    </button>
                  )}
                  <button type="button" onClick={() => void saveEvent()} className="flex-1 rounded-xl bg-slate-800 px-3 py-2 text-sm font-medium text-white">
                    저장
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
