import { useEffect, useMemo, useState } from 'react'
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
  { id: 'local-routine-1', name: 'English Study', category: 'EN', color: '#dbeafe', monthlyGoal: 12, current: 7, accent: '#8ab2e4', completed: true },
  { id: 'local-routine-2', name: 'Workout', category: 'WORKOUT', color: '#dcfce7', monthlyGoal: 10, current: 6, accent: '#7bbd88', completed: true },
  { id: 'local-routine-3', name: 'Reading', category: 'READ', color: '#fef3c7', monthlyGoal: 8, current: 4, accent: '#d9b768', completed: false },
  { id: 'local-routine-4', name: 'Yoga', category: 'YOGA', color: '#f3e8ff', monthlyGoal: 8, current: 3, accent: '#a98ad8', completed: true },
]

const initialEvents: EventItem[] = [
  { id: 'local-event-1', title: 'English Study', date: '2026-08-05', start: '09:00', end: '09:45', color: '#dbeafe', category: 'EN' },
  { id: 'local-event-2', title: 'Workout', date: '2026-08-07', start: '18:30', end: '19:30', color: '#dcfce7', category: 'WORKOUT' },
  { id: 'local-event-3', title: 'Design review', date: '2026-08-12', start: '14:00', end: '15:00', color: '#ffe4e6', category: 'MEETING' },
  { id: 'local-event-4', title: 'Reading', date: '2026-08-18', start: '20:00', end: '20:45', color: '#fef3c7', category: 'READ' },
  { id: 'local-event-5', title: 'Yoga', date: '2026-08-24', start: '07:00', end: '07:45', color: '#f3e8ff', category: 'YOGA' },
  { id: 'local-event-6', title: 'Planning', date: '2026-08-30', start: '10:00', end: '11:00', color: '#e0e7ff', category: 'PLAN' },
]

const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const hours = Array.from({ length: 24 }, (_, index) => index)

const ADMIN_EMAIL = '2winmer@naver.com'
const ALLOWED_EMAILS_KEY = 'calendar-allowed-emails'
const hasSupabaseConfig = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

function normalizeEmail(value: string) {
  return value.trim().toLowerCase()
}

function getAllowedEmailsFromStorage() {
  if (typeof window === 'undefined') {
    return [ADMIN_EMAIL]
  }

  try {
    const raw = window.localStorage.getItem(ALLOWED_EMAILS_KEY)
    if (!raw) {
      return [ADMIN_EMAIL]
    }

    const parsed = JSON.parse(raw) as string[]
    const normalized = Array.from(new Set((parsed || []).map((email) => normalizeEmail(email)).filter(Boolean)))
    if (!normalized.includes(ADMIN_EMAIL)) {
      normalized.unshift(ADMIN_EMAIL)
    }
    return normalized
  } catch {
    return [ADMIN_EMAIL]
  }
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

function formatMonth(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date)
}

function formatWeekRange(date: Date): string {
  const start = getWeekStart(date)
  const end = new Date(start)
  end.setDate(start.getDate() + 6)

  const sameMonth = start.getMonth() === end.getMonth()
  if (sameMonth) {
    return `${new Intl.DateTimeFormat('en-US', { month: 'long' }).format(start)} ${start.getDate()}-${end.getDate()}, ${start.getFullYear()}`
  }

  return `${new Intl.DateTimeFormat('en-US', { month: 'short' }).format(start)} ${start.getDate()} - ${new Intl.DateTimeFormat('en-US', { month: 'short' }).format(end)} ${end.getDate()}, ${start.getFullYear()}`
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
  const [session, setSession] = useState<Session | null>(null)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [allowedEmails, setAllowedEmails] = useState<string[]>(() => getAllowedEmailsFromStorage())
  const [adminEmailInput, setAdminEmailInput] = useState('')
  const [activePanel, setActivePanel] = useState<'calendar' | 'manage'>('calendar')
  const [newRoutine, setNewRoutine] = useState({
    name: '',
    category: '',
    color: pastelPalette[0],
    monthlyGoal: 4,
  })
  const [eventDraft, setEventDraft] = useState({
    title: '',
    date: toDateKey(new Date()),
    start: '09:00',
    end: '10:00',
    location: '',
    description: '',
    color: pastelPalette[0],
  })

  useEffect(() => {
    const nextAllowedEmails = getAllowedEmailsFromStorage()
    setAllowedEmails(nextAllowedEmails)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ALLOWED_EMAILS_KEY, JSON.stringify(nextAllowedEmails))
    }
  }, [])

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

  const isEmailAllowed = (email: string) => {
    const normalized = normalizeEmail(email)
    return normalized === ADMIN_EMAIL || allowedEmails.includes(normalized)
  }

  const persistAllowedEmails = (nextEmails: string[]) => {
    const normalized = Array.from(new Set(nextEmails.map((email) => normalizeEmail(email)).filter(Boolean)))
    const withAdmin = normalized.includes(ADMIN_EMAIL) ? normalized : [ADMIN_EMAIL, ...normalized]
    setAllowedEmails(withAdmin)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ALLOWED_EMAILS_KEY, JSON.stringify(withAdmin))
    }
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

    if (!isEmailAllowed(email)) {
      setAuthMessage('허용된 이메일만 가입/로그인이 가능합니다. 관리자에게 이메일 등록을 요청해주세요.')
      return
    }

    setAuthLoading(true)
    setAuthMessage('')

    if (authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password })

      setAuthLoading(false)

      if (error) {
        setAuthMessage(error.message)
        return
      }

      if (data.session) {
        setSession(data.session)
        setAuthMessage('회원가입이 완료되었습니다.')
        return
      }

      setAuthMessage('회원가입이 완료되었습니다. 확인 이메일을 확인한 뒤 로그인해 주세요.')
      setAuthMode('login')
      return
    }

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

  const addRoutineToCalendar = (date: Date, routine: Routine) => {
    const localEvent: EventItem = {
      id: createClientId('local-event'),
      title: routine.name,
      date: toDateKey(date),
      start: '09:00',
      end: '10:00',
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
      start_time: '09:00',
      end_time: '10:00',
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
          start: savedEvent.start_time ?? '09:00',
          end: savedEvent.end_time ?? '10:00',
          color: routine.color,
          category: routine.category,
          location: savedEvent.location ?? undefined,
          description: savedEvent.description ?? undefined,
        }, ...current])
      }
    })
  }

  const toggleRoutineComplete = async (routineId: string) => {
    const target = routines.find((routine) => routine.id === routineId)
    if (!target) return

    const nextCompleted = !target.completed

    setRoutines((current) => current.map((routine) => {
      if (routine.id !== routineId) return routine

      const nextCurrent = nextCompleted ? Math.min(routine.monthlyGoal, routine.current + 1) : Math.max(0, routine.current - 1)
      return {
        ...routine,
        completed: nextCompleted,
        current: nextCurrent,
      }
    }))

    if (!session?.user.id) return

    const today = toDateKey(new Date())
    const { data: existingRows, error: lookupError } = await supabase
      .from('routine_completions')
      .select('id')
      .eq('user_id', session.user.id)
      .eq('routine_id', routineId)
      .eq('completed_date', today)

    if (lookupError) {
      return
    }

    if (existingRows && existingRows.length > 0) {
      await supabase.from('routine_completions').delete().eq('id', existingRows[0].id)
      return
    }

    await supabase.from('routine_completions').insert({
      user_id: session.user.id,
      routine_id: routineId,
      completed_date: today,
    })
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

  const openNewEventForm = (date: Date = selectedDate) => {
    setEditingEventId(null)
    setEventDraft({
      title: '',
      date: toDateKey(date),
      start: '09:00',
      end: '10:00',
      location: '',
      description: '',
      color: pastelPalette[0],
    })
    setShowEventForm(true)
  }

  const openEventEditor = (event: EventItem) => {
    setEditingEventId(event.id)
    setEventDraft({
      title: event.title,
      date: event.date,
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
      setEventDraft({
        title: '',
        date: toDateKey(selectedDate),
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
      end_date: payload.date,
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
    setEventDraft({
      title: '',
      date: toDateKey(selectedDate),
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
  const isAdmin = session?.user.email?.toLowerCase() === ADMIN_EMAIL

  const addAllowedEmail = () => {
    const normalized = normalizeEmail(adminEmailInput)
    if (!normalized || !normalized.includes('@')) {
      return
    }

    persistAllowedEmails([...allowedEmails, normalized])
    setAdminEmailInput('')
  }

  const removeAllowedEmail = (email: string) => {
    const next = allowedEmails.filter((item) => item !== normalizeEmail(email))
    persistAllowedEmails(next)
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6fb] p-6">
        <div className="w-full max-w-md rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Personal planner</p>
          <h1 className="mt-3 text-3xl font-semibold text-slate-800">Login</h1>
          <p className="mt-2 text-sm text-slate-500">Use your email to sign in securely with Supabase Auth.</p>

          <div className="mt-6 space-y-3">
            <div className="flex gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={[
                  'flex-1 rounded-lg px-3 py-2 text-sm font-medium transition',
                  authMode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500',
                ].join(' ')}
              >
                로그인
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={[
                  'flex-1 rounded-lg px-3 py-2 text-sm font-medium transition',
                  authMode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500',
                ].join(' ')}
              >
                회원가입
              </button>
            </div>

            <input
              type="email"
              value={authEmail}
              onChange={(event) => setAuthEmail(event.target.value)}
              placeholder="you@example.com"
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
              {authLoading ? '처리 중...' : authMode === 'login' ? '로그인' : '회원가입'}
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
        <header className="mb-5 flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Personal planner</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-800 md:text-[2rem]">Calendar</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
              {(['month', 'week'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={[
                    'rounded-full px-3 py-1.5 text-sm font-medium transition',
                    view === mode ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700',
                  ].join(' ')}
                >
                  {mode === 'month' ? 'Month' : 'Week'}
                </button>
              ))}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setActivePanel((current) => current === 'manage' ? 'calendar' : 'manage')}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                관리
              </button>
            )}

            <button
              type="button"
              onClick={goToToday}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Today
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
              Logout
            </button>
          </div>
        </header>

        <div className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3">
          <div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Signed in as</div>
            <div className="text-sm font-semibold text-slate-700">{session.user.email}</div>
          </div>
          <div className="text-xs text-slate-500">{isAdmin ? '관리자 계정' : 'User-scoped calendar data'}</div>
        </div>

        {isAdmin && activePanel === 'manage' ? (
          <div className="mb-5 rounded-[24px] border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-semibold text-slate-800">관리</h2>
            <p className="mt-2 text-sm text-slate-500">허용된 이메일만 가입할 수 있도록 관리합니다.</p>

            <div className="mt-5 flex flex-col gap-3 md:flex-row">
              <input
                type="email"
                value={adminEmailInput}
                onChange={(event) => setAdminEmailInput(event.target.value)}
                placeholder="new-user@example.com"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none"
              />
              <button
                type="button"
                onClick={addAllowedEmail}
                className="rounded-xl bg-slate-800 px-4 py-3 text-sm font-medium text-white"
              >
                이메일 추가
              </button>
            </div>

            <div className="mt-5 space-y-2">
              {allowedEmails.map((email) => (
                <div key={email} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <span>{email}</span>
                  {email !== ADMIN_EMAIL && (
                    <button
                      type="button"
                      onClick={() => removeAllowedEmail(email)}
                      className="text-xs font-medium text-red-500"
                    >
                      삭제
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 xl:flex-row">
            <main className="flex-1 overflow-hidden rounded-[24px] border border-slate-200 bg-white">
              {view === 'month' ? (
                <>
                  <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80">
                    {weekdayLabels.map((label) => (
                      <div key={label} className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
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
                          onClick={() => setSelectedDate(date)}
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault()
                            const routineId = event.dataTransfer.getData('routine-id')
                            const match = routines.find((item) => item.id === routineId)
                            if (match) {
                              addRoutineToCalendar(date, match)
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
                                isToday ? 'bg-[#dfeafc] text-slate-800' : 'text-inherit',
                              ].join(' ')}
                            >
                              {date.getDate()}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                openNewEventForm(date)
                              }}
                              className="text-[10px] font-medium text-slate-400 hover:text-slate-700"
                            >
                              +
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            {dayEvents.slice(0, 3).map((event) => (
                              <button
                                key={event.id}
                                type="button"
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
                      <div className="border-r border-slate-200 px-2 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Time</div>
                      {weekDays.map((day) => {
                        const key = toDateKey(day)
                        const isToday = key === toDateKey(new Date())
                        return (
                          <div key={key} className={['border-r border-slate-200 px-2 py-3 text-center', isToday ? 'bg-[#f2f6ff]' : ''].join(' ')}>
                            <div className="text-[10px] uppercase tracking-[0.12em] text-slate-400">{weekdayLabels[day.getDay()]}</div>
                            <div className={['mt-1 text-sm font-semibold', isToday ? 'text-slate-800' : 'text-slate-600'].join(' ')}>{day.getDate()}</div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="max-h-[720px] overflow-y-auto">
                      {hours.map((hour) => (
                        <div key={hour} className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 last:border-b-0">
                          <div className="border-r border-slate-200 bg-slate-50/60 px-2 py-2 text-[10px] text-slate-400">{String(hour).padStart(2, '0')}:00</div>
                          {weekDays.map((day) => {
                            const dayKey = toDateKey(day)
                            const dayEvents = events.filter((event) => event.date === dayKey)

                            return (
                              <div
                                key={`${dayKey}-${hour}`}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => {
                                  event.preventDefault()
                                  const routineId = event.dataTransfer.getData('routine-id')
                                  const match = routines.find((item) => item.id === routineId)
                                  if (match) {
                                    addRoutineToCalendar(day, match)
                                  }
                                }}
                                className="min-h-[68px] border-r border-slate-200 bg-white p-1"
                              >
                                {dayEvents
                                  .filter((event) => {
                                    const { startMinutes } = getEventTimeRange(event)
                                    return Math.floor(startMinutes / 60) === hour
                                  })
                                  .map((event) => (
                                    <div
                                      key={event.id}
                                      className="rounded-lg px-2 py-1 text-[10px] font-medium text-slate-700"
                                      style={{ backgroundColor: event.color, borderLeft: `3px solid ${event.color}` }}
                                    >
                                      <div className="font-semibold">{event.title}</div>
                                      <div className="text-[9px] opacity-80">{event.start} - {event.end}</div>
                                    </div>
                                  ))}
                              </div>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </main>

            <aside className="w-full xl:max-w-[360px]">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Routine</p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-800">Panel</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200"
                  >
                    + Add
                  </button>
                </div>

                {showAddForm && (
                  <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 text-sm font-semibold text-slate-700">Create routine</div>
                    <div className="space-y-2">
                      <input
                        value={newRoutine.name}
                        onChange={(event) => setNewRoutine((current) => ({ ...current, name: event.target.value }))}
                        placeholder="Routine name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none ring-0 placeholder:text-slate-400"
                      />
                      <input
                        value={newRoutine.category}
                        onChange={(event) => setNewRoutine((current) => ({ ...current, category: event.target.value }))}
                        placeholder="Category (EN)"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none placeholder:text-slate-400"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={newRoutine.monthlyGoal}
                          onChange={(event) => setNewRoutine((current) => ({ ...current, monthlyGoal: Number(event.target.value) || 1 }))}
                          className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-sm outline-none"
                        />
                        <span className="text-xs text-slate-500">monthly goal</span>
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
                        <button type="button" onClick={() => void handleAddRoutine()} className="flex-1 rounded-xl bg-slate-800 px-3 py-2 text-sm font-medium text-white">Save</button>
                        <button type="button" onClick={() => setShowAddForm(false)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600">Cancel</button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {routines.map((routine) => (
                    <div
                      key={routine.id}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'copy'
                        event.dataTransfer.setData('routine-id', routine.id)
                      }}
                      className="cursor-grab rounded-2xl border border-slate-200 bg-white p-3 active:cursor-grabbing"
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

                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => void deleteRoutine(routine.id)} className="text-xs text-slate-400 hover:text-slate-600">Delete</button>
                          <button type="button" onClick={() => void toggleRoutineComplete(routine.id)} className="text-xl transition hover:scale-105" aria-label={`Toggle routine ${routine.name}`}>
                            {routine.completed ? '♥' : '♡'}
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                        <span>Goal</span>
                        <span className="font-medium text-slate-700">{routine.current}/{routine.monthlyGoal}</span>
                      </div>

                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min((routine.current / routine.monthlyGoal) * 100, 100)}%`, backgroundColor: routine.accent }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}

        {showEventForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-[520px] rounded-[28px] border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-800">{editingEventId !== null ? 'Edit event' : 'Create event'}</h3>
                <button type="button" onClick={() => setShowEventForm(false)} className="text-sm text-slate-500 hover:text-slate-700">Close</button>
              </div>

              <div className="space-y-3">
                <input
                  value={eventDraft.title}
                  onChange={(event) => setEventDraft((current) => ({ ...current, title: event.target.value }))}
                  placeholder="Event title"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400"
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={eventDraft.date}
                    onChange={(event) => setEventDraft((current) => ({ ...current, date: event.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={eventDraft.start}
                      onChange={(event) => setEventDraft((current) => ({ ...current, start: event.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="time"
                    value={eventDraft.end}
                    onChange={(event) => setEventDraft((current) => ({ ...current, end: event.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none"
                  />
                  <input
                    value={eventDraft.location}
                    onChange={(event) => setEventDraft((current) => ({ ...current, location: event.target.value }))}
                    placeholder="Location"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400"
                  />
                </div>

                <textarea
                  value={eventDraft.description}
                  onChange={(event) => setEventDraft((current) => ({ ...current, description: event.target.value }))}
                  rows={4}
                  placeholder="Notes"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400"
                />

                <div>
                  <div className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Color</div>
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
                      Delete
                    </button>
                  )}
                  <button type="button" onClick={() => void saveEvent()} className="flex-1 rounded-xl bg-slate-800 px-3 py-2 text-sm font-medium text-white">
                    Save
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
