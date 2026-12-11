import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowDownLeft, ArrowUpRight, Check, LockKeyhole, LogOut, Wallet } from 'lucide-react'
import type { Database } from './database.types'
import { supabase } from './supabase'

type TransactionKind = 'income' | 'expense'
type Transaction = Pick<
  Database['public']['Tables']['transactions']['Row'],
  'id' | 'kind' | 'amount' | 'created_at'
>

const DEMO_BALANCE_CENTS = 145_000
const MAX_AMOUNT_CENTS = 999_999_999_999
const amountFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatMoney(cents: number) {
  return `Rs. ${amountFormatter.format(cents / 100)}`
}

function getTransactionsErrorMessage(
  action: 'load' | 'save',
  error: { code?: string; message: string },
) {
  const missingTable =
    error.code === 'PGRST205' ||
    error.message.includes("Could not find the table 'public.transactions'")

  if (missingTable) {
    const outcome =
      action === 'save'
        ? 'This transaction was not saved.'
        : 'Your existing data has not been changed.'
    return `Supabase cannot find public.transactions. Run supabase/schema.sql in your Supabase SQL Editor, then reload the app. ${outcome}`
  }

  return `Could not ${action} your transactions: ${error.message}`
}

function App() {
  const isDemo = !supabase
  const hasPartialSupabaseConfig =
    Boolean(import.meta.env.VITE_SUPABASE_URL) !== Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY)
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(isDemo)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [amount, setAmount] = useState('')
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadingTransactions, setLoadingTransactions] = useState(false)

  useEffect(() => {
    if (!supabase) return

    let active = true
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(sessionError.message)
      setSession(data.session)
      setAuthReady(true)
    })

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthReady(true)
      setError('')
      setNotice('')
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !session) {
      setTransactions([])
      return
    }

    let active = true
    setLoadingTransactions(true)
    setError('')
    supabase
      .from('transactions')
      .select('id, kind, amount, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) {
          setError(getTransactionsErrorMessage('load', queryError))
          setTransactions([])
        } else {
          setTransactions(data ?? [])
        }
        setLoadingTransactions(false)
      })

    return () => {
      active = false
    }
  }, [session])

  const balanceCents = useMemo(
    () =>
      transactions.reduce((total, transaction) => {
        const cents = Math.round(Number(transaction.amount) * 100)
        return total + (transaction.kind === 'income' ? cents : -cents)
      }, isDemo ? DEMO_BALANCE_CENTS : 0),
    [isDemo, transactions],
  )

  async function addTransaction(kind: TransactionKind) {
    const cents = Math.round(Number(amount) * 100)
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > MAX_AMOUNT_CENTS) {
      setError('Enter an amount between Rs. 0.01 and Rs. 9,999,999,999.99.')
      return
    }

    setError('')
    setNotice('')
    setSaving(true)

    if (supabase && session) {
      const { data, error: insertError } = await supabase
        .from('transactions')
        .insert({
          user_id: session.user.id,
          kind,
          amount: cents / 100,
        })
        .select('id, kind, amount, created_at')
        .single()

      if (insertError) {
        setError(getTransactionsErrorMessage('save', insertError))
        setSaving(false)
        return
      }

      setTransactions((current) => [data, ...current])
    } else {
      setTransactions((current) => [
        {
          id: crypto.randomUUID(),
          kind,
          amount: cents / 100,
          created_at: new Date().toISOString(),
        },
        ...current,
      ])
      setNotice('Demo only — this transaction is not saved. Connect Supabase to keep it.')
    }

    setAmount('')
    setSaving(false)
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return

    setError('')
    setNotice('')
    setSaving(true)
    const result =
      authMode === 'sign-in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })

    if (result.error) {
      setError(result.error.message)
    } else if (authMode === 'sign-up' && !result.data.session) {
      setNotice('Check your email to confirm your account, then sign in.')
    }
    setSaving(false)
  }

  async function signOut() {
    if (!supabase) return
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) setError(`Could not sign out: ${signOutError.message}`)
  }

  if (!authReady) {
    return (
      <main className="page-shell">
        <div className="loading-state" role="status">Connecting to your account…</div>
      </main>
    )
  }

  if (!isDemo && !session) {
    return (
      <main className="page-shell">
        <section className="tracker-card auth-card" aria-label="Account access">
          <header className="card-header">
            <div className="brand">
              <span className="brand-icon"><Wallet size={19} strokeWidth={1.8} /></span>
              <span>MONEY TRACKER</span>
            </div>
          </header>
          <form className="auth-form" onSubmit={handleAuth}>
            <div className="auth-intro">
              <span className="auth-lock"><LockKeyhole size={17} /></span>
              <div>
                <h1>{authMode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h1>
                <p>Your money stays private to your account.</p>
              </div>
            </div>
            <label className="field-label" htmlFor="email">Email address</label>
            <input
              id="email"
              className="auth-input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <label className="field-label" htmlFor="password">Password</label>
            <input
              id="password"
              className="auth-input"
              type="password"
              autoComplete={authMode === 'sign-in' ? 'current-password' : 'new-password'}
              placeholder="At least 6 characters"
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {error && <p className="feedback error" role="alert">{error}</p>}
            {notice && <p className="feedback success" role="status">{notice}</p>}
            <button className="auth-submit" type="submit" disabled={saving}>
              {saving ? 'Please wait…' : authMode === 'sign-in' ? 'Sign in' : 'Create account'}
            </button>
            <p className="auth-switch">
              {authMode === 'sign-in' ? 'New here?' : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'sign-in' ? 'sign-up' : 'sign-in')
                  setError('')
                  setNotice('')
                }}
              >
                {authMode === 'sign-in' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </form>
        </section>
      </main>
    )
  }

  return (
    <main className="page-shell">
      <div className="tracker-column">
        {isDemo && (
          <div className="demo-banner" role="status">
            <span className="demo-dot" />
            Demo preview <span className="demo-separator">·</span>             {hasPartialSupabaseConfig
              ? 'Supabase setup is incomplete — configure both keys'
              : 'Connect Supabase to save your money'}
          </div>
        )}
        <section className="tracker-card" aria-label="Money tracker">
          <header className="card-header">
            <div className="brand">
              <span className="brand-icon"><Wallet size={19} strokeWidth={1.8} /></span>
              <span>MONEY TRACKER</span>
            </div>
            {!isDemo && (
              <button className="sign-out" type="button" onClick={signOut} aria-label="Sign out">
                <LogOut size={16} />
              </button>
            )}
          </header>

          <div className="card-content">
            <label className="amount-entry" htmlFor="amount">
              <span className="amount-label">Enter Amount</span>
              <span className="amount-input-row">
                <span className="currency-symbol">Rs.</span>
                <input
                  id="amount"
                  type="number"
                  min="0.01"
                  max="9999999999.99"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value)
                    if (error) setError('')
                    if (notice) setNotice('')
                  }}
                  aria-label="Transaction amount in Nepali rupees"
                />
              </span>
            </label>

            <div className="action-row">
              <button
                className="transaction-button income-button"
                type="button"
                onClick={() => addTransaction('income')}
                disabled={saving || !amount}
              >
                <span className="button-symbol">+</span> Income
              </button>
              <button
                className="transaction-button expense-button"
                type="button"
                onClick={() => addTransaction('expense')}
                disabled={saving || !amount}
              >
                <span className="button-symbol">−</span> Expense
              </button>
            </div>

            {error && <p className="feedback error" role="alert">{error}</p>}
            {notice && <p className="feedback success" role="status">{notice}</p>}

            <section className="balance-panel" aria-label="Available fund">
              <span className="balance-label">Available Fund</span>
              <strong className="balance-amount">{formatMoney(balanceCents)}</strong>
              <span className="balance-updated">
                {loadingTransactions ? 'Updating your balance…' : isDemo ? 'Updated just now' : 'Your current balance'}
              </span>
            </section>
          </div>
        </section>

        {transactions.length > 0 && (
          <section className="activity-panel" aria-label="Recent transactions">
            <div className="activity-heading">
              <h2>Recent activity</h2>
              <span>{transactions.length} {transactions.length === 1 ? 'entry' : 'entries'}</span>
            </div>
            <ul className="transaction-list">
              {transactions.slice(0, 5).map((transaction) => {
                const income = transaction.kind === 'income'
                return (
                  <li className="transaction-item" key={transaction.id}>
                    <span className={`transaction-icon ${income ? 'is-income' : 'is-expense'}`}>
                      {income ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                    </span>
                    <span className="transaction-description">
                      <strong>{income ? 'Income' : 'Expense'}</strong>
                      <span>{new Date(transaction.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}</span>
                    </span>
                    <strong className={`transaction-value ${income ? 'is-income-text' : 'is-expense-text'}`}>
                      {income ? '+' : '−'}{formatMoney(Math.round(Number(transaction.amount) * 100))}
                    </strong>
                  </li>
                )
              })}
            </ul>
            {transactions.length > 5 && (
              <p className="activity-footer"><Check size={14} /> Showing your latest 5 transactions</p>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

export default App
