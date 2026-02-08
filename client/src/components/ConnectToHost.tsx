/**
 * NoPain Cloud Gaming - Connect to Host Component
 * Simple form to connect directly to a Sunshine host
 */

import { useState, useCallback } from 'react';
import './ConnectToHost.css';

interface ConnectToHostProps {
  onConnect: (hostIp: string) => void;
  onBack: () => void;
}

export function ConnectToHost({ onConnect, onBack }: ConnectToHostProps) {
  const [hostIp, setHostIp] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = useCallback(async () => {
    if (!hostIp.trim()) {
      setError('הזן את כתובת ה-IP של המחשב');
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      // Try to verify the host is reachable
      // Note: Direct fetch to Sunshine won't work due to CORS, 
      // so we'll just try to connect
      onConnect(hostIp.trim());
    } catch (err) {
      setError('לא ניתן להתחבר. וודא ש-Sunshine רץ ושה-IP נכון.');
      setIsConnecting(false);
    }
  }, [hostIp, onConnect]);

  return (
    <div className="connect-to-host">
      <button className="back-button" onClick={onBack}>
        ← חזרה
      </button>

      <div className="connect-content">
        <h1>🎮 התחברות למחשב</h1>
        <p>הזן את כתובת ה-IP של המחשב שעליו רץ Sunshine</p>

        <div className="input-group">
          <input
            type="text"
            placeholder="192.168.1.x"
            value={hostIp}
            onChange={(e) => setHostIp(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
            disabled={isConnecting}
            autoFocus
          />
          <button 
            className="connect-button"
            onClick={handleConnect}
            disabled={isConnecting || !hostIp.trim()}
          >
            {isConnecting ? '🔄 מתחבר...' : '🚀 התחבר'}
          </button>
        </div>

        {error && (
          <div className="error-message">{error}</div>
        )}

        <div className="instructions">
          <h3>📋 הוראות מהירות:</h3>
          <ol>
            <li>
              <strong>על מחשב ה-Windows:</strong>
              <ul>
                <li>התקן <a href="https://github.com/LizardByte/Sunshine/releases" target="_blank" rel="noopener">Sunshine</a></li>
                <li>פתח CMD והקלד: <code>ipconfig</code></li>
                <li>העתק את ה-IPv4 Address</li>
              </ul>
            </li>
            <li>
              <strong>הזן את ה-IP למעלה</strong>
            </li>
            <li>
              <strong>וודא שאתה באותה רשת WiFi</strong>
            </li>
          </ol>
        </div>

        <div className="example-box">
          <span className="label">דוגמה:</span>
          <code>192.168.1.15</code>
        </div>
      </div>
    </div>
  );
}
