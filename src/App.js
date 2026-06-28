import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Setup from './pages/Setup'
import Parent from './pages/Parent'
import Dashboard from './pages/Dashboard'

const navStyle = {
  position: 'fixed', bottom: 0, left: 0, right: 0,
  background: 'rgba(10,10,20,0.95)', backdropFilter: 'blur(12px)',
  borderTop: '1px solid #1e3a5f',
  display: 'flex', justifyContent: 'center', gap: 32,
  padding: '12px 0', zIndex: 999
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Setup />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/parent" element={<Parent />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
      <nav style={navStyle}>
        {[['/', '⚙️ Setup'], ['/parent', '🏠 Patient'], ['/dashboard', '📊 Dashboard']].map(([to, label]) => (
          <NavLink key={to} to={to}
            style={({ isActive }) => ({
              color: isActive ? '#fff' : '#6b7280',
              textDecoration: 'none', fontSize: 13,
              fontWeight: isActive ? 700 : 400,
              fontFamily: 'system-ui'
            })}>
            {label}
          </NavLink>
        ))}
      </nav>
    </BrowserRouter>
  )
}
