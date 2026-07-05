import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, LogOut, Heart, MapPin, Sparkles, User, ShieldAlert } from 'lucide-react';
import LandingPage from './components/LandingPage';
import LoginSignup from './components/LoginSignup';
import DonorDashboard from './components/DonorDashboard';
import RecipientDashboard from './components/RecipientDashboard';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [currentView, setCurrentView] = useState('landing'); // 'landing', 'login', 'signup', 'donor-dashboard', 'recipient-dashboard'
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [publicStats, setPublicStats] = useState({ total_kg_saved: 0, total_meals_provided: 0 });
  const notifRef = useRef(null);

  // Sync token and user from localStorage on load
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        setToken(savedToken);
        setUser(parsedUser);
        // Direct to correct dashboard
        if (parsedUser.role === 'donor') {
          setCurrentView('donor-dashboard');
        } else if (parsedUser.role === 'recipient') {
          setCurrentView('recipient-dashboard');
        }
      } catch (err) {
        localStorage.clear();
      }
    }
    fetchPublicStats();
  }, []);

  // Fetch notifications if logged in
  useEffect(() => {
    if (token) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 15000); // Poll every 15s
      return () => clearInterval(interval);
    }
  }, [token]);

  // Click outside notification panel listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchPublicStats = async () => {
    try {
      const res = await fetch('/api/stats/public');
      if (res.ok) {
        const data = await res.json();
        setPublicStats(data);
      }
    } catch (err) {
      console.error('Failed to fetch public stats:', err);
    }
  };

  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notifications', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  const markNotificationRead = async (id) => {
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        setNotifications(notifications.map(n => n.id === id ? { ...n, read: 1 } : n));
      }
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const handleLogin = (jwtToken, loggedUser) => {
    localStorage.setItem('token', jwtToken);
    localStorage.setItem('user', JSON.stringify(loggedUser));
    setToken(jwtToken);
    setUser(loggedUser);

    if (loggedUser.role === 'donor') {
      setCurrentView('donor-dashboard');
    } else {
      setCurrentView('recipient-dashboard');
    }
    fetchNotifications();
  };

  const handleLogout = () => {
    localStorage.clear();
    setToken(null);
    setUser(null);
    setNotifications([]);
    setCurrentView('landing');
  };

  const activeUnreadCount = notifications.filter(n => n.read === 0).length;

  return (
    <div className="min-h-screen bg-background font-body text-charcoal flex flex-col">
      {/* Navigation Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm px-6 py-4 flex items-center justify-between">
        <div
          onClick={() => setCurrentView(user ? (user.role === 'donor' ? 'donor-dashboard' : 'recipient-dashboard') : 'landing')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold text-lg shadow-sm">
            <Heart className="w-5 h-5 fill-white" />
          </div>
          <div>
            <h1 className="font-heading font-bold text-xl text-primary leading-tight">FoodBridge</h1>
            <p className="text-[10px] text-slate tracking-wider uppercase font-semibold">Surplus Rescue Network</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              {/* User Identity Display */}
              <div className="hidden md:flex flex-col items-end border-r pr-4 border-gray-100">
                <span className="text-sm font-semibold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-primary" />
                  {user.organization_name}
                </span>
                <span className="text-xs text-slate uppercase tracking-wider font-semibold">
                  {user.role === 'donor' ? 'Donor (Restaurant)' : 'Recipient (NGO/Shelter)'}
                </span>
              </div>

              {/* Notification Bell Panel */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="w-10 h-10 rounded-full hover:bg-gray-50 flex items-center justify-center relative transition-colors focus:outline-none"
                >
                  <Bell className="w-5 h-5 text-charcoal" />
                  {activeUnreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 bg-danger text-white text-[10px] font-bold w-4.5 h-4.5 rounded-full flex items-center justify-center border border-white">
                      {activeUnreadCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                <AnimatePresence>
                  {showNotifications && (
                    <motion.div
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 15 }}
                      className="absolute right-0 mt-2 w-80 bg-white border border-gray-100 shadow-xl rounded-xl overflow-hidden z-50 max-h-96 flex flex-col"
                    >
                      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                        <span className="font-semibold text-sm">Notifications</span>
                        {activeUnreadCount > 0 && (
                          <span className="text-xs text-primary font-medium">{activeUnreadCount} unread</span>
                        )}
                      </div>
                      <div className="overflow-y-auto flex-1">
                        {notifications.length === 0 ? (
                          <div className="p-8 text-center text-slate text-sm">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((notif) => (
                            <div
                              key={notif.id}
                              onClick={() => {
                                if (notif.read === 0) markNotificationRead(notif.id);
                              }}
                              className={`p-3.5 border-b border-gray-50 last:border-b-0 cursor-pointer transition-colors flex flex-col gap-1 ${notif.read === 0 ? 'bg-green-50/40 hover:bg-green-50/70' : 'hover:bg-gray-50'}`}
                            >
                              <p className="text-xs text-charcoal leading-relaxed">{notif.message}</p>
                              <span className="text-[10px] text-slate self-end">
                                {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-3 py-2 bg-gray-50 hover:bg-gray-100 text-charcoal hover:text-danger rounded-lg transition-colors font-medium text-sm focus:outline-none"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setCurrentView('login');
                }}
                className="px-4 py-2 hover:bg-gray-50 rounded-lg text-sm text-charcoal font-semibold transition-all focus:outline-none"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  setCurrentView('signup');
                }}
                className="px-4 py-2 bg-primary hover:bg-primary-light text-white rounded-lg text-sm font-semibold shadow-sm transition-all focus:outline-none"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Space with Page Transition */}
      <main className="flex-1 flex flex-col relative w-full overflow-x-hidden">
        <AnimatePresence mode="wait">
          {currentView === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.2 }}
              className="w-full flex-grow flex flex-col"
            >
              <LandingPage
                setCurrentView={setCurrentView}
                publicStats={publicStats}
              />
            </motion.div>
          )}

          {(currentView === 'login' || currentView === 'signup') && (
            <motion.div
              key="auth"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="w-full flex flex-col py-12 px-4 justify-center items-center flex-1"
            >
              <LoginSignup
                mode={currentView}
                setMode={setCurrentView}
                onLoginSuccess={handleLogin}
              />
            </motion.div>
          )}

          {currentView === 'donor-dashboard' && user && (
            <motion.div
              key="donor"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              transition={{ duration: 0.2 }}
              className="w-full flex-grow"
            >
              <DonorDashboard
                token={token}
                user={user}
                refreshNotifications={fetchNotifications}
                refreshPublicStats={fetchPublicStats}
              />
            </motion.div>
          )}

          {currentView === 'recipient-dashboard' && user && (
            <motion.div
              key="recipient"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              transition={{ duration: 0.2 }}
              className="w-full flex-grow"
            >
              <RecipientDashboard
                token={token}
                user={user}
                refreshNotifications={fetchNotifications}
                refreshPublicStats={fetchPublicStats}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 py-6 text-center text-xs text-slate-dark mt-auto">
        <p className="font-heading font-medium text-slate">© 2026 FoodBridge. All rights reserved.</p>
        <p className="mt-1 text-[11px] text-slate-light">Rescuing warm meals, fresh produce, and bakery products for our neighbors in need.</p>
      </footer>
    </div>
  );
}

export default App;
