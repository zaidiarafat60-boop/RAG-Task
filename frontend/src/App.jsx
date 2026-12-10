import { useState, useEffect } from 'react';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const savedUser = localStorage.getItem('rag_user');
    const token = localStorage.getItem('rag_token');
    if (savedUser && token) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('rag_token');
    localStorage.removeItem('rag_user');
    setUser(null);
  };

  if (!user) {
    return <AuthPage onAuthSuccess={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return <DashboardPage user={user} onLogout={handleLogout} />;
}