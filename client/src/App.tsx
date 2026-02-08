import { useState } from 'react'
import { LocalTestDashboard } from './components/LocalTestDashboard'
import { ConnectToHost } from './components/ConnectToHost'
import { RemoteStreamDashboard } from './components/RemoteStreamDashboard'
import './App.css'

type AppMode = 'select' | 'local' | 'connect' | 'streaming';

function App() {
  const [mode, setMode] = useState<AppMode>('select');
  const [hostIp, setHostIp] = useState('');

  // Local Test mode
  if (mode === 'local') {
    return <LocalTestDashboard />
  }

  // Connect to host form
  if (mode === 'connect') {
    return (
      <ConnectToHost 
        onConnect={(ip) => {
          setHostIp(ip);
          setMode('streaming');
        }}
        onBack={() => setMode('select')}
      />
    );
  }

  // Streaming mode
  if (mode === 'streaming' && hostIp) {
    return (
      <RemoteStreamDashboard 
        hostIp={hostIp}
        onDisconnect={() => {
          setHostIp('');
          setMode('select');
        }}
      />
    );
  }

  // Mode selection (home page)
  return (
    <div className="mode-selector">
      <div className="mode-content">
        <h1>🎮 NoPain</h1>
        <p>פלטפורמת Cloud Gaming</p>
        
        <div className="mode-options">
          <button 
            className="mode-button remote"
            onClick={() => setMode('connect')}
          >
            <span className="mode-icon">🌐</span>
            <span className="mode-title">התחבר למחשב</span>
            <span className="mode-desc">התחבר למחשב Windows עם Sunshine</span>
          </button>

          <button 
            className="mode-button local"
            onClick={() => setMode('local')}
          >
            <span className="mode-icon">🖥️</span>
            <span className="mode-title">בדיקה מקומית</span>
            <span className="mode-desc">בדוק על ה-Mac עם לכידת מסך</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default App

