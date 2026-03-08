import { useState } from 'react'

const CONTRACTS = [
  { value: 'NQ', label: 'NQ', name: 'Nasdaq-100' },
  { value: 'ES', label: 'ES', name: 'S&P 500' },
  { value: 'Gold', label: 'Gold', name: 'Gold' },
  { value: 'Silver', label: 'Silver', name: 'Silver' },
]

const INTERVALS = [
  { value: '15m', label: '15m', maxDays: 60 },
  { value: '30m', label: '30m', maxDays: 60 },
  { value: '1h', label: '1h', maxDays: 730 },
]

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function addDaysToStr(dateStr, days) {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000)
}

export default function App() {
  const [contract, setContract] = useState('NQ')
  const [interval, setInterval] = useState('15m')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const selectedInterval = INTERVALS.find((i) => i.value === interval)
  const today = todayStr()

  // Derived constraints
  const maxStart = endDate ? addDaysToStr(endDate, -1) : addDaysToStr(today, -1)
  const minEnd = startDate ? addDaysToStr(startDate, 1) : ''
  const maxEnd = startDate
    ? [addDaysToStr(startDate, selectedInterval.maxDays), today].sort()[0]
    : today

  const delta = startDate && endDate ? daysBetween(startDate, endDate) : 0
  const limitPct = delta / selectedInterval.maxDays

  function clearStatus() {
    setError('')
    setSuccess('')
  }

  function handleIntervalChange(val) {
    setInterval(val)
    clearStatus()
    // Clear end date if it now violates the new limit
    if (startDate && endDate) {
      const newMax = INTERVALS.find((i) => i.value === val).maxDays
      if (daysBetween(startDate, endDate) > newMax) setEndDate('')
    }
  }

  function handleStartChange(val) {
    setStartDate(val)
    clearStatus()
    // Clear end date if it's now before/equal to new start, or exceeds limit
    if (endDate) {
      const d = daysBetween(val, endDate)
      if (d <= 0 || d > selectedInterval.maxDays) setEndDate('')
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    clearStatus()

    if (!startDate) return setError('Please select a start date.')
    if (!endDate) return setError('Please select an end date.')
    if (delta <= 0) return setError('End date must be after start date.')
    if (delta > selectedInterval.maxDays)
      return setError(`Range of ${delta} days exceeds the ${selectedInterval.maxDays}-day limit for ${interval}.`)

    setLoading(true)
    try {
      const apiBase = import.meta.env.VITE_API_URL || ''
      const res = await fetch(`${apiBase}/api/fetch-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contract, interval, startDate, endDate }),
      })

      if (!res.ok) {
        const json = await res.json()
        throw new Error(json.error || 'An unexpected error occurred.')
      }

      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="?([^"]+)"?/)
      const filename = match
        ? match[1]
        : `${contract}_Futures_${interval}_${startDate}_to_${endDate}.csv`

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)

      setSuccess(`Downloaded: ${filename}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const selectedContract = CONTRACTS.find((c) => c.value === contract)

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 mb-4">
            <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Futures Data Downloader</h1>
          <p className="text-gray-400 text-sm mt-1">Download historical candlestick data as CSV</p>
        </div>

        {/* Card */}
        <div className="bg-gray-900 rounded-2xl border border-gray-800 p-6 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Contract */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Contract</label>
              <div className="grid grid-cols-4 gap-2">
                {CONTRACTS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => { setContract(c.value); clearStatus() }}
                    className={`py-2 px-2 rounded-lg text-sm font-semibold transition-all border ${
                      contract === c.value
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1.5">{selectedContract.name} Futures</p>
            </div>

            {/* Interval */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Interval</label>
              <div className="grid grid-cols-3 gap-2">
                {INTERVALS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleIntervalChange(opt.value)}
                    className={`py-2 px-3 rounded-lg text-sm font-medium transition-all border ${
                      interval === opt.value
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1.5">Max range: {selectedInterval.maxDays} days</p>
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  max={maxStart}
                  onChange={(e) => handleStartChange(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  min={minEnd}
                  max={maxEnd}
                  onChange={(e) => { setEndDate(e.target.value); clearStatus() }}
                  style={{ colorScheme: 'dark' }}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                />
              </div>
            </div>

            {/* Range progress bar */}
            {startDate && endDate && delta > 0 && (
              <div>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{delta} days selected</span>
                  <span>{selectedInterval.maxDays} day limit</span>
                </div>
                <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      limitPct > 0.9 ? 'bg-yellow-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${Math.min(limitPct * 100, 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 bg-red-900/30 border border-red-700/50 rounded-lg px-3 py-2">
                <svg className="w-4 h-4 text-red-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span className="text-xs text-red-300">{error}</span>
              </div>
            )}

            {/* Success */}
            {success && (
              <div className="flex items-center gap-2 bg-green-900/30 border border-green-700/50 rounded-lg px-3 py-2">
                <svg className="w-4 h-4 text-green-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-xs text-green-300">{success}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl transition-colors text-sm"
            >
              {loading ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Fetching data...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download CSV
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-600 mt-5">
          Data sourced from Yahoo Finance &middot; Ticker: {selectedContract.value}=F
        </p>
      </div>
    </div>
  )
}
