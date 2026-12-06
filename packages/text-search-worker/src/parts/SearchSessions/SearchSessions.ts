import type { SearchSession, SearchSessionBase } from '../SearchSession/SearchSession.ts'
import * as Assert from '../Assert/Assert.ts'

// Sessions are created lazily by searches, so keep only the most recently used ones
// in case a view never disposes its session.
const maxSessions = 16

const sessions: Map<string, SearchSession> = new Map()

const touch = (session: SearchSession): SearchSession => {
  sessions.delete(session.id)
  sessions.set(session.id, session)
  while (sessions.size > maxSessions) {
    const oldestId = sessions.keys().next().value as string
    sessions.delete(oldestId)
  }
  return session
}

export const createSearchSession = (id: string): void => {
  Assert.string(id)
  touch({ base: undefined, id })
}

export const disposeSearchSession = (id: string): void => {
  Assert.string(id)
  sessions.delete(id)
}

export const getOrCreate = (id: string): SearchSession => {
  const existing = sessions.get(id)
  if (existing) {
    return touch(existing)
  }
  return touch({ base: undefined, id })
}

export const setBase = (id: string, base: SearchSessionBase | undefined): void => {
  const existing = sessions.get(id)
  if (!existing) {
    // the session was disposed while the search was running
    return
  }
  sessions.set(id, { ...existing, base })
}

export const reset = (): void => {
  sessions.clear()
}
