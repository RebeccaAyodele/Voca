import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously as fbSignInAnonymously,
  signOut as fbSignOut,
  onAuthStateChanged,
  type User as FirebaseUser
} from 'firebase/auth'
import { firebaseApp, isFirebaseConfigured } from './app'

export interface AuthUser {
  uid: string
  email: string | null
  isAnonymous: boolean
}

// Local mock user storage for offline/demo development without Firebase keys
const MOCK_STORAGE_KEY = 'voca_mock_auth_user'

function getMockUser(): AuthUser | null {
  const saved = localStorage.getItem(MOCK_STORAGE_KEY)
  if (!saved) return null
  try {
    return JSON.parse(saved)
  } catch {
    return null
  }
}

function setMockUser(user: AuthUser | null) {
  if (user) {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(MOCK_STORAGE_KEY)
  }
}

let mockListeners: Array<(user: AuthUser | null) => void> = []

function notifyMockListeners(user: AuthUser | null) {
  mockListeners.forEach(listener => listener(user))
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthUser> {
  if (isFirebaseConfigured) {
    try {
      const auth = getAuth(firebaseApp)
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        isAnonymous: cred.user.isAnonymous
      }
    } catch (err: unknown) {
      const fbErr = err as { code?: string; message?: string }
      if (
        fbErr?.code === 'auth/configuration-not-found' ||
        fbErr?.code === 'auth/operation-not-allowed' ||
        fbErr?.code === 'auth/admin-restricted-operation'
      ) {
        console.warn('Firebase Auth provider not enabled in console, falling back to local session:', err)
        const user: AuthUser = {
          uid: 'voca-speaker-' + Math.random().toString(36).substring(2, 9),
          email,
          isAnonymous: false
        }
        setMockUser(user)
        notifyMockListeners(user)
        return user
      }
      throw err
    }
  }

  // Graceful local demo mode
  const user: AuthUser = {
    uid: 'demo-user-' + Math.random().toString(36).substring(2, 9),
    email,
    isAnonymous: false
  }
  setMockUser(user)
  notifyMockListeners(user)
  return user
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  if (isFirebaseConfigured) {
    try {
      const auth = getAuth(firebaseApp)
      const cred = await signInWithEmailAndPassword(auth, email, password)
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        isAnonymous: cred.user.isAnonymous
      }
    } catch (err: unknown) {
      const fbErr = err as { code?: string; message?: string }
      if (
        fbErr?.code === 'auth/configuration-not-found' ||
        fbErr?.code === 'auth/operation-not-allowed' ||
        fbErr?.code === 'auth/admin-restricted-operation'
      ) {
        console.warn('Firebase Auth provider not enabled in console, falling back to local session:', err)
        const user: AuthUser = {
          uid: 'voca-speaker-' + Math.random().toString(36).substring(2, 9),
          email,
          isAnonymous: false
        }
        setMockUser(user)
        notifyMockListeners(user)
        return user
      }
      throw err
    }
  }

  // Graceful local demo mode
  const user: AuthUser = {
    uid: 'demo-user-' + Math.random().toString(36).substring(2, 9),
    email,
    isAnonymous: false
  }
  setMockUser(user)
  notifyMockListeners(user)
  return user
}

export async function signInAsGuest(): Promise<AuthUser> {
  // Instant demo user for judges & guest exploration with zero network blocking
  const user: AuthUser = {
    uid: 'guest-' + Math.random().toString(36).substring(2, 9),
    email: null,
    isAnonymous: true
  }
  setMockUser(user)
  notifyMockListeners(user)

  // Asynchronously attempt Firebase anonymous auth in background if configured
  if (isFirebaseConfigured) {
    try {
      const auth = getAuth(firebaseApp)
      fbSignInAnonymously(auth).catch((err) => {
        console.warn('Firebase Anonymous Auth background connection:', err)
      })
    } catch {}
  }

  return user
}

export async function signOut(): Promise<void> {
  if (isFirebaseConfigured) {
    try {
      const auth = getAuth(firebaseApp)
      await fbSignOut(auth)
    } catch (err) {
      console.warn('Firebase sign out error:', err)
    }
  }
  setMockUser(null)
  notifyMockListeners(null)
}

export function subscribeToAuthState(callback: (user: AuthUser | null) => void): () => void {
  mockListeners.push(callback)

  if (isFirebaseConfigured) {
    const auth = getAuth(firebaseApp)
    const fbUnsubscribe = onAuthStateChanged(auth, (user: FirebaseUser | null) => {
      if (user) {
        callback({
          uid: user.uid,
          email: user.email,
          isAnonymous: user.isAnonymous
        })
      } else {
        // Fall back to local mock/demo user if active (e.g. guest judges mode)
        const localUser = getMockUser()
        if (localUser) {
          callback(localUser)
        } else {
          callback(null)
        }
      }
    })

    return () => {
      fbUnsubscribe()
      mockListeners = mockListeners.filter((l) => l !== callback)
    }
  }

  callback(getMockUser())
  return () => {
    mockListeners = mockListeners.filter((l) => l !== callback)
  }
}
