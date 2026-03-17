/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { Search, Server, Activity, Globe, ShieldAlert, Cpu, WifiOff, AlertTriangle, Github } from 'lucide-react'
import './App.css'

// ── Types ─────────────────────────────────────────────────────
interface Host {
  id: number
  ip_address: string
  port: number
  banner: string
  country: string
  device_type: string
  risk_level: string
  timestamp: string
}

interface StatItem {
  port?: number
  country?: string
  risk_level?: string
  count: number
}

interface StatsData {
  total_hosts: number
  top_ports: StatItem[]
  top_countries: StatItem[]
  risk_levels: StatItem[]
}

interface InsightsData {
  categories: Array<{ device_type: string; count: number }>
  high_risk_hosts: Partial<Host>[]
}

// ── API Client ────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:3001/api'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const API_KEY = (import.meta as any).env?.VITE_API_KEY || ''

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'x-api-key': API_KEY },
})

// ── Helpers ───────────────────────────────────────────────────

/** Convert ISO 3166-1 alpha-2 country code to flag emoji */
function countryFlag(code: string): string {
  if (!code || code.length !== 2) return '🌐'
  return code
    .toUpperCase()
    .split('')
    .map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65))
    .join('')
}

/** Risk level → CSS suffix */
function riskClass(level: string): string {
  const map: Record<string, string> = {
    Critical: 'critical',
    High: 'high',
    Medium: 'medium',
    Low: 'low',
  }
  return map[level] ?? 'low'
}

/** Animate a number from prev to next using rAF */
function useAnimatedCounter(target: number, duration = 800) {
  const [display, setDisplay] = useState(target)
  const prev = useRef(target)
  const raf = useRef<number>(0)

  useEffect(() => {
    const start = prev.current
    const diff = target - start
    if (diff === 0) return

    const startTime = performance.now()

    const step = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(start + diff * eased))
      if (progress < 1) {
        raf.current = requestAnimationFrame(step)
      } else {
        prev.current = target
      }
    }

    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [target, duration])

  return display
}

// ── App ───────────────────────────────────────────────────────
function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Host[]>([])
  const [stats, setStats] = useState<StatsData>({ total_hosts: 0, top_ports: [], top_countries: [], risk_levels: [] })
  const [insights, setInsights] = useState<InsightsData>({ categories: [], high_risk_hosts: [] })
  const [loading, setLoading] = useState(false)
  const [apiStatus, setApiStatus] = useState<'online' | 'offline'>('online')

  const animatedTotal = useAnimatedCounter(stats.total_hosts)

  const fetchStats = useCallback(async () => {
    try {
      const res = await apiClient.get('/stats')
      if (res.data) {
        setStats(res.data)
        setApiStatus('online')
      }
    } catch {
      setApiStatus('offline')
    }
  }, [])

  const fetchInsights = useCallback(async () => {
    try {
      const res = await apiClient.get('/ai/insights')
      if (res.data) setInsights(res.data)
    } catch (err) {
      console.error('Insights fetch error', err)
    }
  }, [])

  const handleSearch = useCallback(
    async (e?: React.FormEvent, overrideQuery?: string) => {
      if (e) e.preventDefault()
      setLoading(true)
      const q = overrideQuery !== undefined ? overrideQuery : query
      try {
        const res = await apiClient.get(`/search?q=${encodeURIComponent(q)}`)
        setResults(res.data.matches || [])
      } catch (err) {
        console.error('Search error', err)
      }
      setLoading(false)
    },
    [query]
  )

  const setHint = (hint: string) => {
    setQuery(hint)
    handleSearch(undefined, hint)
  }

  // Initial load + polling
  useEffect(() => {
    fetchStats()
    fetchInsights()
    handleSearch()

    const interval = setInterval(() => {
      fetchStats()
      fetchInsights()
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="app-container">

      {/* ── Navbar ── */}
      <nav className="navbar">
        <div className="logo">
          <Globe className="neon-text-cyan" size={22} />
          <span className="brand">
            Ether<span className="neon-text-cyan">Lens</span>
          </span>
          <div className={`status-pill ${apiStatus}`}>
            <div className="dot" />
            {apiStatus.toUpperCase()}
          </div>
        </div>
        <div className="nav-links">
          <a href="#">Explore</a>
          <a href="#">Docs</a>
          <a href="https://github.com/johnvteixido/etherlens" target="_blank" rel="noopener noreferrer" className="nav-cta">
            GitHub
          </a>
        </div>
      </nav>

      {/* ── Main ── */}
      <main className="main-content">

        {/* Hero */}
        <section className="search-section">
          <div className="hero-eyebrow">🛰 Live Internet Reconnaissance</div>
          <h1 className="hero-title">
            The Search Engine for the{' '}
            <span className="neon-text-magenta">Internet of Things</span>
          </h1>
          <p className="hero-subtitle">
            Discover exposed devices, servers, and critical infrastructure. Powered by an autonomous AI scanner.
          </p>

          <form className="search-bar-container" onSubmit={handleSearch}>
            <Search className="search-icon" size={18} />
            <input
              type="text"
              className="search-input"
              placeholder="Search e.g. port:22  country:US  type:Router  apache"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search hosts"
            />
            <button type="submit" className="search-btn">Scan</button>
          </form>

          <div className="search-hints">
            <span>Try:</span>
            <button onClick={() => setHint('port:22')}>port:22</button>
            <button onClick={() => setHint('type:Web Server')}>type:Web Server</button>
            <button onClick={() => setHint('type:IP Camera')}>type:IP Camera</button>
            <button onClick={() => setHint('nginx')}>nginx</button>
          </div>
        </section>

        {/* Dashboard */}
        <div className="dashboard-grid">

          {/* ── Sidebar ── */}
          <aside className="sidebar">

            {/* Live index count */}
            <div className="stat-card glass-panel">
              <h3><Activity size={14} /> Live Index</h3>
              <div className="stat-value neon-text-cyan">{animatedTotal.toLocaleString()}</div>
              <div className="stat-label">Nodes Indexed</div>
            </div>

            {/* Risk Levels */}
            <div className="stat-card glass-panel flex-col">
              <h3><ShieldAlert size={14} /> Risk Levels</h3>
              <ul className="stat-list">
                {stats.risk_levels?.map((r) => (
                  <li key={r.risk_level}>
                    <span className={`badge risk-${riskClass(r.risk_level ?? '')}`}>
                      {r.risk_level}
                    </span>
                    <span className="count">{r.count}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* AI Categories */}
            <div className="stat-card glass-panel flex-col">
              <h3><Cpu size={14} className="neon-text-cyan" /> AI Categories</h3>
              <ul className="stat-list">
                {insights.categories?.map((c) => (
                  <li key={c.device_type}>
                    <span>{c.device_type}</span>
                    <span className="count">{c.count}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Top Ports */}
            <div className="stat-card glass-panel flex-col">
              <h3><Server size={14} /> Top Ports</h3>
              <ul className="stat-list">
                {stats.top_ports?.map((p) => (
                  <li key={p.port}>
                    <span>{p.port}</span>
                    <span className="count">{p.count}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* High Risk Hosts */}
            {insights.high_risk_hosts?.length > 0 && (
              <div className="stat-card glass-panel high-risk-card">
                <h3><AlertTriangle size={14} /> High Risk Hosts</h3>
                <div className="high-risk-list">
                  {insights.high_risk_hosts.slice(0, 5).map((h, i) => (
                    <div key={i} className="high-risk-item">
                      <div className="high-risk-ip">{h.ip_address}</div>
                      <div className="high-risk-meta">
                        {countryFlag(h.country ?? '')} {h.country} · Port {h.port}
                      </div>
                      <div className="high-risk-meta">{h.device_type}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </aside>

          {/* ── Results ── */}
          <section className="results-area">
            {!loading && results.length > 0 && (
              <div className="results-header">
                <div className="results-count">
                  Showing <strong>{results.length}</strong> result{results.length !== 1 ? 's' : ''}
                  {query && <> for <strong>"{query}"</strong></>}
                </div>
              </div>
            )}

            {loading ? (
              <div className="loading-state">
                <div className="spinner" />
                <p>Querying Global Lens...</p>
              </div>
            ) : (
              <div className="results-list">
                {results.length === 0 ? (
                  <div className="no-results glass-panel">
                    <ShieldAlert className="neon-text-magenta" size={48} />
                    <h2>No targets found</h2>
                    <p>Try broadening your search or wait for the daemon to index more hosts.</p>
                  </div>
                ) : (
                  results.map((host) => (
                    <div key={host.id} className="host-card glass-panel">
                      <div className="host-header">
                        <div className="host-ip">{host.ip_address}</div>
                        <div className="host-meta">
                          <span className="badge category-badge">{host.device_type}</span>
                          <span className={`badge risk-${riskClass(host.risk_level)}`}>
                            {host.risk_level} Risk
                          </span>
                          <span className="host-country-badge">
                            {countryFlag(host.country)} {host.country}
                          </span>
                        </div>
                      </div>
                      <div className="host-details">
                        <div className="host-port">
                          <Server size={13} /> Port {host.port}
                        </div>
                        <div className="host-time">
                          🕐 {new Date(host.timestamp).toLocaleString()}
                        </div>
                      </div>
                      <div className="host-banner">
                        <pre>{host.banner}</pre>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>

        </div>
      </main>

      {/* ── Offline Toast ── */}
      {apiStatus === 'offline' && (
        <div className="offline-toast">
          <WifiOff size={15} />
          API server is unreachable — retrying…
        </div>
      )}

      {/* ── Footer ── */}
      <footer className="footer">
        <span>© {new Date().getFullYear()} EtherLens · MIT License</span>
        <div className="footer-links">
          <a href="https://github.com/johnvteixido/etherlens" target="_blank" rel="noopener noreferrer">
            <Github size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
            GitHub
          </a>
          <a href="https://github.com/johnvteixido/etherlens/issues" target="_blank" rel="noopener noreferrer">Report Issue</a>
          <a href="https://github.com/johnvteixido/etherlens/blob/main/SECURITY.md" target="_blank" rel="noopener noreferrer">Security</a>
        </div>
      </footer>

    </div>
  )
}

export default App
