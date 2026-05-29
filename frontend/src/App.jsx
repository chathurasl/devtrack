import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import featuresDoc from '../../FEATURES.md?raw';
import './index.css';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001/api';

const CATEGORY_POINTS = {
  "Bad Code Quality": 2,
  "Careless Mistake": 2,
  "Repeated Same Mistake": 4,
  "Minor Production Issue": 2,
  "Critical Production Issue": 5,
  "Master Branch Conflict": 3,
  "Master Merge Without Approval": 2,
  "Release Delay": 5,
  "Security Vulnerability": 3,
  "Poor Documentation": 2,
  "Poor Communication": 2,
  "Poor Teamwork": 2,
  "Unresolved QA Feedback": 4,
  "Not Taking Responsibility": 5,
  "Uncover Scenarios": 5,
  "TC documentation issues": 4,
  "Issue misidentification": 2,
  "Invalid issue reporting": 2
};

const getEvaluationPeriod = (dateStr) => {
  const d = new Date(dateStr);
  let evalMonth = d.getMonth();
  let evalYear = d.getFullYear();

  if (d.getDate() >= 21) {
    evalMonth += 1;
    if (evalMonth > 11) {
      evalMonth = 0;
      evalYear += 1;
    }
  }

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${monthNames[evalMonth]} ${evalYear}`;
};

const generatePeriods = () => {
  const periods = [];
  const d = new Date();
  let evalMonth = d.getMonth() + (d.getDate() >= 21 ? 1 : 0);
  let currentEvalDate = new Date(d.getFullYear(), evalMonth, 1);

  for (let i = 0; i < 12; i++) {
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    periods.push(`${monthNames[currentEvalDate.getMonth()]} ${currentEvalDate.getFullYear()}`);
    currentEvalDate.setMonth(currentEvalDate.getMonth() - 1);
  }
  return periods;
};

const EVALUATION_PERIODS = generatePeriods();

const formatReporterName = (email) => {
  if (!email) return 'Unknown';
  const namePart = email.split('@')[0];
  return namePart.split('.').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
};

function App() {
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(!!localStorage.getItem('adminToken'));
  const [adminUser, setAdminUser] = useState(JSON.parse(localStorage.getItem('adminUser')) || null);

  const [isDevAuthenticated, setIsDevAuthenticated] = useState(!!localStorage.getItem('devToken'));
  const [devUser, setDevUser] = useState(JSON.parse(localStorage.getItem('devUser')) || null);
  const [loginType, setLoginType] = useState('admin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [developers, setDevelopers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [selectedDev, setSelectedDev] = useState(null);
  const [mistakes, setMistakes] = useState([]);

  const [selectedPeriod, setSelectedPeriod] = useState(EVALUATION_PERIODS[0]);
  const [viewMode, setViewMode] = useState('dashboard');
  const [stats, setStats] = useState(null);

  const [currentHash, setCurrentHash] = useState(window.location.hash);

  const [devStats, setDevStats] = useState(null);
  const [devMistakes, setDevMistakes] = useState([]);

  // Developer Modal State
  const [showDevModal, setShowDevModal] = useState(false);
  const [editingDev, setEditingDev] = useState(null);
  const [newDevName, setNewDevName] = useState('');
  const [newDevEmail, setNewDevEmail] = useState('');
  const [newDevType, setNewDevType] = useState('Frontend');
  const [selectedAdminIds, setSelectedAdminIds] = useState([]);

  // Mistake Modal State
  const [showMistakeModal, setShowMistakeModal] = useState(false);
  const [editingMistake, setEditingMistake] = useState(null);
  const [mistakeType, setMistakeType] = useState('Bad Code Quality');
  const [mistakeDesc, setMistakeDesc] = useState('');
  const [mistakeDeduct, setMistakeDeduct] = useState(2);
  const [mistakeDate, setMistakeDate] = useState(new Date().toISOString().split('T')[0]);

  // Confirm Modal State
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  // Password Modal State
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');

  // Forgot Password Request (login page)
  const [showForgotPanel, setShowForgotPanel] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState({ text: '', ok: false });

  // Password Reset Requests (super admin)
  const [pwdResetRequests, setPwdResetRequests] = useState([]);
  const [resetActionMsg, setResetActionMsg] = useState({});


  const getHeaders = () => {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
    };
  };

  useEffect(() => {
    if (isAdminAuthenticated) {
      fetchDevelopers();
      fetchAdmins();
      fetchStats();
      if (adminUser?.is_super_admin) {
        fetchPasswordResetRequests();
      }
    }
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (isDevAuthenticated) {
      fetchDevMe();
    }
  }, [isDevAuthenticated]);

  const fetchDevMe = async () => {
    try {
      const res = await fetch(`${API_BASE}/dev/me`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('devToken')}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setDevStats(data.developer);
        setDevMistakes(data.mistakes);
      } else {
        handleLogout();
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const handleHashChange = () => setCurrentHash(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (isAdminAuthenticated) {
      if (viewMode === 'dashboard') {
        fetchStats();
      } else if (selectedDev) {
        fetchMistakes(selectedDev.id);
      }
    }
  }, [selectedDev, isAdminAuthenticated, viewMode, selectedPeriod]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const endpoint = loginType === 'admin' ? '/login' : '/dev/login';
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (res.ok) {
        const data = await res.json();
        if (loginType === 'admin') {
          localStorage.setItem('adminToken', data.token);
          localStorage.setItem('adminUser', JSON.stringify(data.user));
          setAdminUser(data.user);
          setIsAdminAuthenticated(true);
        } else {
          localStorage.setItem('devToken', data.token);
          localStorage.setItem('devUser', JSON.stringify(data.user));
          setDevUser(data.user);
          setIsDevAuthenticated(true);
        }
      } else {
        const errorData = await res.json();
        setLoginError(errorData.error || 'Login failed');
      }
    } catch (err) {
      setLoginError('Server error');
    }
  };

  // Submit a password reset request from the login page
  const handleRequestPasswordReset = async (e) => {
    e.preventDefault();
    setForgotMsg({ text: '', ok: false });
    try {
      const res = await fetch(`${API_BASE}/request-password-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail })
      });
      const data = await res.json();
      if (res.ok) {
        setForgotMsg({ text: data.message, ok: true });
        setForgotEmail('');
      } else {
        setForgotMsg({ text: data.error, ok: false });
      }
    } catch {
      setForgotMsg({ text: 'Server error. Please try again.', ok: false });
    }
  };

  // Fetch all pending password reset requests (super admin)
  const fetchPasswordResetRequests = async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/password-reset-requests`, { headers: getHeaders() });
      if (res.ok) setPwdResetRequests(await res.json());
    } catch (err) {
      console.error('Failed to fetch reset requests', err);
    }
  };

  // Super admin resets a user's password to default
  const handleResetUserPassword = async (id) => {
    setResetActionMsg(prev => ({ ...prev, [id]: { text: 'Resetting...', ok: null } }));
    try {
      const res = await fetch(`${API_BASE}/admin/reset-user-password/${id}`, {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (res.ok) {
        setResetActionMsg(prev => ({ ...prev, [id]: { text: '✓ Done', ok: true } }));
        setPwdResetRequests(prev => prev.filter(r => r.id !== id));
      } else {
        setResetActionMsg(prev => ({ ...prev, [id]: { text: data.error, ok: false } }));
      }
    } catch {
      setResetActionMsg(prev => ({ ...prev, [id]: { text: 'Server error', ok: false } }));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('devToken');
    localStorage.removeItem('devUser');
    setIsAdminAuthenticated(false);
    setIsDevAuthenticated(false);
    setAdminUser(null);
    setDevUser(null);
    setSelectedDev(null);
    setDevelopers([]);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg('');
    try {
      const endpoint = isAdminAuthenticated ? '/password' : '/dev/password';
      const token = isAdminAuthenticated ? localStorage.getItem('adminToken') : localStorage.getItem('devToken');
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword })
      });
      if (res.ok) {
        setPwdMsg('Password updated successfully!');
        setTimeout(() => {
          setShowPwdModal(false);
          setNewPassword('');
          setPwdMsg('');
        }, 1500);
      } else {
        const data = await res.json();
        setPwdMsg(data.error || 'Failed to update');
      }
    } catch (err) {
      setPwdMsg('Server error');
    }
  };

  const fetchDevelopers = async () => {
    try {
      const res = await fetch(`${API_BASE}/developers`, { headers: getHeaders() });
      if (res.status === 401 || res.status === 403) return handleLogout();
      const data = await res.json();
      setDevelopers(data);
      if (data.length > 0 && !selectedDev) {
        setSelectedDev(data[0]);
      } else if (selectedDev) {
        const updated = data.find(d => d.id === selectedDev.id);
        if (updated) setSelectedDev(updated);
      }
    } catch (err) {
      console.error('Failed to fetch developers', err);
    }
  };

  const fetchAdmins = async () => {
    try {
      const res = await fetch(`${API_BASE}/admins`, { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setAdmins(data);
      }
    } catch (err) {
      console.error('Failed to fetch admins', err);
    }
  };

  const fetchMistakes = async (devId) => {
    try {
      const res = await fetch(`${API_BASE}/developers/${devId}/mistakes`, { headers: getHeaders() });
      const data = await res.json();
      setMistakes(data);
    } catch (err) {
      console.error('Failed to fetch mistakes', err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/statistics?period=${encodeURIComponent(selectedPeriod)}`, { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (err) {
      console.error('Failed to fetch stats', err);
    }
  };

  const openDevModal = (dev = null) => {
    if (dev) {
      setEditingDev(dev);
      setNewDevName(dev.name);
      setNewDevEmail(dev.email || '');
      setNewDevType(dev.type || 'Frontend');
      setSelectedAdminIds(dev.admin_ids ? dev.admin_ids.split(',').map(Number) : []);
    } else {
      setEditingDev(null);
      setNewDevName('');
      setNewDevEmail('');
      setNewDevType('Frontend');
      setSelectedAdminIds(adminUser ? [adminUser.id] : []);
    }
    setShowDevModal(true);
  };

  const handleSaveDeveloper = async (e) => {
    e.preventDefault();
    if (!newDevName.trim()) return;

    if (editingDev) {
      try {
        const res = await fetch(`${API_BASE}/developers/${editingDev.id}`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify({ name: newDevName, email: newDevEmail, type: newDevType, admin_ids: selectedAdminIds })
        });
        const updatedDev = await res.json();

        const updatedDevs = developers.map(d => d.id === updatedDev.id ? { ...d, name: updatedDev.name, email: updatedDev.email, type: updatedDev.type, admin_ids: updatedDev.admin_ids } : d);
        setDevelopers(updatedDevs);
        setSelectedDev({ ...selectedDev, name: updatedDev.name, email: updatedDev.email, type: updatedDev.type, admin_ids: updatedDev.admin_ids });
        setShowDevModal(false);
      } catch (err) {
        console.error(err);
      }
    } else {
      try {
        const res = await fetch(`${API_BASE}/developers`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({ name: newDevName, email: newDevEmail, type: newDevType, admin_ids: selectedAdminIds })
        });
        const newDev = await res.json();
        setDevelopers([...developers, newDev]);
        setSelectedDev(newDev);
        setViewMode('developer');
        setShowDevModal(false);
        fetchStats();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteDeveloper = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Developer',
      message: 'Are you sure you want to delete this developer and all their issues?',
      onConfirm: async () => {
        try {
          await fetch(`${API_BASE}/developers/${selectedDev.id}`, { method: 'DELETE', headers: getHeaders() });
          const updatedDevs = developers.filter(d => d.id !== selectedDev.id);
          setDevelopers(updatedDevs);
          setSelectedDev(updatedDevs.length > 0 ? updatedDevs[0] : null);
          setConfirmModal({ isOpen: false });
          fetchStats();
        } catch (err) {
          console.error(err);
        }
      }
    });
  };

  const openMistakeModal = (mistake = null) => {
    if (mistake) {
      setEditingMistake(mistake);
      setMistakeType(mistake.issue_type || 'Bad Code Quality');
      setMistakeDesc(mistake.description);

      let initDeduct = mistake.deduction;
      if (mistake.issue_type === 'Innovation / Bonus') {
        initDeduct = Math.abs(mistake.deduction);
      } else if (mistake.issue_type === 'Other') {
        initDeduct = Math.abs(mistake.deduction);
      }
      setMistakeDeduct(initDeduct);
      setMistakeDate(mistake.date ? new Date(mistake.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    } else {
      setEditingMistake(null);
      setMistakeType('Bad Code Quality');
      setMistakeDesc('');
      setMistakeDeduct(2);
      setMistakeDate(new Date().toISOString().split('T')[0]);
    }
    setShowMistakeModal(true);
  };

  const closeMistakeModal = () => {
    setShowMistakeModal(false);
    setEditingMistake(null);
    setMistakeType('Bad Code Quality');
    setMistakeDesc('');
    setMistakeDeduct(2);
    setMistakeDate(new Date().toISOString().split('T')[0]);
  };

  const handleSaveMistake = async (e) => {
    e.preventDefault();
    if (!mistakeDesc.trim() || !selectedDev) return;

    let finalDeduct = mistakeDeduct;
    if (mistakeType === 'Innovation / Bonus') {
      finalDeduct = -Math.abs(mistakeDeduct); // Always bonus
    } else if (mistakeType === 'Other') {
      finalDeduct = Math.abs(mistakeDeduct); // Always deduction
    } else {
      finalDeduct = CATEGORY_POINTS[mistakeType] || 2;
    }

    if (editingMistake) {
      try {
        const res = await fetch(`${API_BASE}/mistakes/${editingMistake.id}`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify({ issue_type: mistakeType, description: mistakeDesc, deduction: finalDeduct, date: mistakeDate })
        });
        const data = await res.json();

        const updatedMistakes = mistakes.map(m => m.id === data.id ? { ...m, issue_type: data.issue_type, description: data.description, deduction: data.deduction, date: data.date } : m);
        setMistakes(updatedMistakes);

        const updatedDevs = developers.map(d => d.id === selectedDev.id ? { ...d, score: data.newScore } : d);
        setDevelopers(updatedDevs);
        setSelectedDev({ ...selectedDev, score: data.newScore });
        closeMistakeModal();
        fetchStats();
      } catch (err) {
        console.error(err);
      }
    } else {
      try {
        const res = await fetch(`${API_BASE}/mistakes`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({ developer_id: selectedDev.id, issue_type: mistakeType, description: mistakeDesc, deduction: finalDeduct, date: mistakeDate })
        });
        const data = await res.json();
        setMistakes([{ ...data, date: data.date || new Date().toISOString() }, ...mistakes]);

        const updatedDevs = developers.map(d => d.id === selectedDev.id ? { ...d, score: data.newScore } : d);
        setDevelopers(updatedDevs);
        setSelectedDev({ ...selectedDev, score: data.newScore });
        closeMistakeModal();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteMistake = (mistakeId) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Evaluation',
      message: 'Are you sure you want to delete this logged item?',
      onConfirm: async () => {
        try {
          const res = await fetch(`${API_BASE}/mistakes/${mistakeId}`, { method: 'DELETE', headers: getHeaders() });
          const data = await res.json();

          setMistakes(mistakes.filter(m => m.id !== mistakeId));

          const updatedDevs = developers.map(d => d.id === selectedDev.id ? { ...d, score: data.newScore } : d);
          setDevelopers(updatedDevs);
          setSelectedDev({ ...selectedDev, score: data.newScore });
          setConfirmModal({ isOpen: false });
          fetchStats();
        } catch (err) {
          console.error(err);
        }
      }
    });
  };

  if (currentHash === '#docs') {
    return (
      <div className="app-container" style={{ flexDirection: 'column', alignItems: 'center', height: 'auto', minHeight: '100vh', padding: '40px 0' }}>
        <div style={{ width: '100%', maxWidth: '800px', marginBottom: '24px' }}>
          <a href="#" className="btn" style={{ textDecoration: 'none', display: 'inline-block' }}>&larr; Back to App</a>
        </div>
        <div className="glass markdown-body" style={{ padding: '40px', borderRadius: '16px', maxWidth: '800px', width: '100%' }}>
          <ReactMarkdown>
            {featuresDoc}
          </ReactMarkdown>
        </div>
      </div>
    );
  }

  if (!isAdminAuthenticated && !isDevAuthenticated) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="glass" style={{ padding: '40px', width: '100%', maxWidth: '420px', textAlign: 'center' }}>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
            <button
              className={`btn ${loginType === 'admin' ? '' : 'glass'}`}
              style={{ flex: 1, background: loginType === 'admin' ? 'var(--accent-color)' : 'rgba(255,255,255,0.1)' }}
              onClick={() => { setLoginType('admin'); setLoginError(''); setShowForgotPanel(false); setForgotMsg({ text: '', ok: false }); }}
            >
              Admin
            </button>
            <button
              className={`btn ${loginType === 'dev' ? '' : 'glass'}`}
              style={{ flex: 1, background: loginType === 'dev' ? 'var(--accent-color)' : 'rgba(255,255,255,0.1)' }}
              onClick={() => { setLoginType('dev'); setLoginError(''); setShowForgotPanel(false); setForgotMsg({ text: '', ok: false }); }}
            >
              Developer
            </button>
          </div>

          {!showForgotPanel ? (
            <>
              <h2 style={{ marginBottom: '24px' }}>{loginType === 'admin' ? 'Admin Login' : 'Developer Login'}</h2>
              {loginError && <p style={{ color: 'var(--danger-color)', marginBottom: '16px' }}>{loginError}</p>}
              <form onSubmit={handleLogin}>
                <div className="input-group" style={{ textAlign: 'left' }}>
                  <label>Email Address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
                </div>
                <div className="input-group" style={{ textAlign: 'left', marginBottom: '8px' }}>
                  <label>Password</label>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <div style={{ textAlign: 'right', marginBottom: '24px' }}>
                  <button
                    type="button"
                    onClick={() => { setShowForgotPanel(true); setForgotMsg({ text: '', ok: false }); setForgotEmail(''); }}
                    style={{ background: 'none', border: 'none', color: 'var(--accent-color)', cursor: 'pointer', fontSize: '0.82rem', padding: 0 }}
                  >
                    Forgot Password?
                  </button>
                </div>
                <button type="submit" className="btn" style={{ width: '100%', marginBottom: '24px' }}>
                  Login to DevTrack
                </button>
              </form>
              <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '16px' }}>
                <a href="#docs" style={{ color: 'var(--accent-color)', textDecoration: 'none', fontSize: '0.9rem' }}>📖 Read Features Documentation</a>
              </div>
            </>
          ) : (
            <>
              <h2 style={{ marginBottom: '8px' }}>Forgot Password?</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '24px' }}>
                Enter your email and a reset request will be sent to the super admin.
              </p>
              {forgotMsg.text && (
                <p style={{
                  color: forgotMsg.ok ? 'var(--success-color)' : 'var(--danger-color)',
                  marginBottom: '16px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: forgotMsg.ok ? 'rgba(16,185,129,0.1)' : 'rgba(244,63,94,0.1)',
                  fontSize: '0.88rem'
                }}>
                  {forgotMsg.ok ? '✓ ' : '✗ '}{forgotMsg.text}
                </p>
              )}
              <form onSubmit={handleRequestPasswordReset}>
                <div className="input-group" style={{ textAlign: 'left', marginBottom: '20px' }}>
                  <label>Your Email Address</label>
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    autoFocus
                    placeholder="e.g. you@company.com"
                  />
                </div>
                <button type="submit" className="btn" style={{ width: '100%', marginBottom: '16px' }}>
                  Send Reset Request
                </button>
              </form>
              <button
                onClick={() => { setShowForgotPanel(false); setForgotMsg({ text: '', ok: false }); }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}
              >
                ← Back to Login
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const getScoreClass = (score) => {
    if (score >= 90) return 'score-good';
    if (score >= 75) return 'score-warn';
    return 'score-bad';
  };

  if (isDevAuthenticated && devUser) {
    return (
      <div className="app-container glass">
        <div className="sidebar border-r glass" style={{ position: 'relative' }}>
          <h2>DevTrack</h2>
          <div style={{ marginBottom: '20px', padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Logged in as Dev</p>
            <p style={{ fontSize: '0.9rem', fontWeight: 'bold', wordBreak: 'break-all' }}>{devUser.email}</p>
          </div>
          <ul className="developer-list">
            <li className="active">
              <span>📊 My Dashboard</span>
            </li>
          </ul>
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button className="btn" onClick={() => setShowPwdModal(true)} style={{ background: 'rgba(255,255,255,0.1)' }}>
              Change Password
            </button>
            <button className="btn danger" onClick={handleLogout} style={{ background: 'rgba(244, 63, 94, 0.1)', color: 'var(--danger-color)' }}>
              Logout
            </button>
          </div>
        </div>
        <div className="main-content">
          <div className="dashboard-view">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h1 style={{ margin: 0 }}>My Dashboard</h1>
              <div className="input-group" style={{ maxWidth: '200px', marginBottom: 0 }}>
                <select
                  value={selectedPeriod}
                  onChange={e => setSelectedPeriod(e.target.value)}
                  className="glass"
                  style={{ padding: '8px', color: '#fff', cursor: 'pointer' }}
                >
                  <option value="All Time">All Time</option>
                  {EVALUATION_PERIODS.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            {devStats ? (
              (() => {
                const filteredDevMistakes = selectedPeriod === 'All Time' ? devMistakes : devMistakes.filter(m => getEvaluationPeriod(m.date) === selectedPeriod);
                const periodScore = selectedPeriod === 'All Time' ? devStats.score : 100 - filteredDevMistakes.reduce((sum, m) => sum + m.deduction, 0);
                return (
                  <>
                    <div className="dashboard-grid">
                      <div className="stat-card glass" style={{ borderTop: '4px solid #38bdf8' }}>
                        <h3>My Score</h3>
                        <div className={`value ${getScoreClass(periodScore)}`} style={{ color: '#38bdf8' }}>{periodScore}</div>
                      </div>
                      <div className="stat-card glass" style={{ borderTop: '4px solid #10b981' }}>
                        <h3>Total Issues</h3>
                        <div className="value" style={{ color: '#10b981' }}>{filteredDevMistakes.length}</div>
                      </div>
                    </div>
                    <h3 style={{ marginTop: '32px', marginBottom: '16px' }}>My Evaluations</h3>
                    <div className="mistakes-container">
                      {filteredDevMistakes.length === 0 ? (
                        <div className="empty-state glass">No evaluations found.</div>
                      ) : (
                        filteredDevMistakes.map(m => (
                          <div key={m.id} className="mistake-card glass">
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                                <span style={{ fontSize: '0.7rem', background: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: '8px', textTransform: 'uppercase' }}>
                                  {m.issue_type || 'General'}
                                </span>
                                {m.reporter_email && (
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                    by {formatReporterName(m.reporter_email)}
                                  </span>
                                )}
                              </div>
                              <h4>{m.description}</h4>
                              <p>{new Date(m.date).toLocaleString()}</p>
                            </div>
                            <div className="mistake-deduction" style={{ color: m.deduction < 0 ? 'var(--success-color)' : 'var(--danger-color)', background: m.deduction < 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)' }}>
                              {m.deduction < 0 ? `+${Math.abs(m.deduction)} pts` : `-${m.deduction} pts`}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="empty-state glass">Loading your stats...</div>
            )}
          </div>
        </div>
        {showPwdModal && (
          <div className="modal-overlay" style={{ zIndex: 3000 }}>
            <div className="modal-content glass" style={{ maxWidth: '400px' }}>
              <div className="modal-header">
                <h3>Change Password</h3>
                <button className="close-btn" onClick={() => setShowPwdModal(false)}>&times;</button>
              </div>
              {pwdMsg && <p style={{ color: pwdMsg.includes('success') ? 'var(--success-color)' : 'var(--danger-color)', marginBottom: '16px' }}>{pwdMsg}</p>}
              <form onSubmit={handleChangePassword}>
                <div className="input-group">
                  <label>New Password</label>
                  <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required autoFocus />
                </div>
                <button className="btn" type="submit" style={{ width: '100%' }}>Update Password</button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  const filteredMistakes = mistakes.filter(m => getEvaluationPeriod(m.date) === selectedPeriod);
  const dynamicScore = 100 - filteredMistakes.reduce((sum, m) => sum + m.deduction, 0);

  const getTypeColor = (type) => {
    if (type === 'Frontend') return '#38bdf8';
    if (type === 'Backend') return '#10b981';
    if (type === 'QA') return '#f59e0b';
    return '#fff';
  };

  return (
    <div className="app-container glass">
      {/* Sidebar */}
      <div className="sidebar border-r glass" style={{ position: 'relative' }}>
        <h2>DevTrack</h2>

        {/* Admin Profile */}
        {adminUser && (
          <div style={{ marginBottom: '20px', padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Logged in as</p>
            <p style={{ fontSize: '0.9rem', fontWeight: 'bold', wordBreak: 'break-all' }}>{adminUser.email}</p>
            <span style={{
              display: 'inline-block',
              marginTop: '8px',
              padding: '2px 8px',
              borderRadius: '8px',
              fontSize: '0.7rem',
              background: adminUser.is_super_admin ? 'rgba(56, 189, 248, 0.2)' : 'rgba(16, 185, 129, 0.2)',
              color: adminUser.is_super_admin ? '#38bdf8' : '#10b981'
            }}>
              {adminUser.is_super_admin ? 'Super Admin' : 'Admin'}
            </span>
          </div>
        )}

        <ul className="developer-list">
          <li
            className={viewMode === 'dashboard' ? 'active' : ''}
            onClick={() => setViewMode('dashboard')}
            style={{ marginBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '16px' }}
          >
            <span>📊 Overview Dashboard</span>
          </li>
          <div style={{ padding: '0 8px', marginBottom: '8px', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Developers</div>
          {developers.map(dev => (
            <li
              key={dev.id}
              className={viewMode === 'developer' && selectedDev?.id === dev.id ? 'active' : ''}
              onClick={() => { setSelectedDev(dev); setViewMode('developer'); }}
            >
              <span>{dev.name}</span>
            </li>
          ))}
          {developers.length === 0 && (
            <div className="empty-state" style={{ padding: '20px' }}>No developers yet.</div>
          )}
        </ul>
        <button className="btn" onClick={() => openDevModal()} style={{ marginBottom: '8px' }}>
          + Add Developer
        </button>

        {!!adminUser?.is_super_admin && (
          <button
            className={`btn ${viewMode === 'password-resets' ? '' : 'glass'}`}
            onClick={() => { setViewMode('password-resets'); fetchPasswordResetRequests(); }}
            style={{
              marginBottom: '16px',
              background: viewMode === 'password-resets' ? 'rgba(251,146,60,0.25)' : 'rgba(255,255,255,0.07)',
              color: viewMode === 'password-resets' ? '#fb923c' : 'var(--text-muted)',
              border: viewMode === 'password-resets' ? '1px solid rgba(251,146,60,0.4)' : '1px solid rgba(255,255,255,0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'
            }}
          >
            <span>🔑 Password Resets</span>
            {pwdResetRequests.length > 0 && (
              <span style={{
                background: '#fb923c', color: '#fff', borderRadius: '10px',
                padding: '1px 7px', fontSize: '0.72rem', fontWeight: 'bold'
              }}>
                {pwdResetRequests.length}
              </span>
            )}
          </button>
        )}


        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button className="btn" onClick={() => setShowPwdModal(true)} style={{ background: 'rgba(255,255,255,0.1)' }}>
            Change Password
          </button>
          <button className="btn danger" onClick={handleLogout} style={{ background: 'rgba(244, 63, 94, 0.1)', color: 'var(--danger-color)' }}>
            Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {viewMode === 'password-resets' && !!adminUser?.is_super_admin ? (
          <div className="dashboard-view">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
              <div>
                <h1 style={{ margin: 0 }}>🔑 Password Reset Requests</h1>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>Reset a user's password to their default. Admin → 123456 | Developer → 12345</p>
              </div>
              <button
                className="btn glass"
                onClick={fetchPasswordResetRequests}
                style={{ background: 'rgba(255,255,255,0.08)', fontSize: '0.85rem' }}
              >
                ↻ Refresh
              </button>
            </div>

            {pwdResetRequests.length === 0 ? (
              <div className="dashboard-panel glass" style={{ textAlign: 'center', padding: '48px 24px' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>✅</div>
                <h3 style={{ color: 'var(--text-muted)' }}>No pending requests</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>All password reset requests have been handled.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {pwdResetRequests.map(req => (
                  <div
                    key={req.id}
                    className="glass"
                    style={{
                      padding: '18px 20px',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                      borderLeft: '4px solid #fb923c'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                        <span style={{
                          fontSize: '0.72rem',
                          padding: '2px 8px',
                          borderRadius: '8px',
                          fontWeight: 'bold',
                          textTransform: 'uppercase',
                          background: req.user_type === 'admin' ? 'rgba(56,189,248,0.15)' : 'rgba(16,185,129,0.15)',
                          color: req.user_type === 'admin' ? '#38bdf8' : '#10b981'
                        }}>
                          {req.user_type}
                        </span>
                        <span style={{ fontWeight: '600', fontSize: '0.95rem' }}>{req.email}</span>
                      </div>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: 0 }}>
                        Requested: {new Date(req.created_at).toLocaleString()}
                      </p>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', margin: '2px 0 0' }}>
                        Default password will be: <strong style={{ color: '#fff' }}>{req.user_type === 'admin' ? '123456' : '12345'}</strong>
                      </p>
                    </div>
                    <button
                      className="btn"
                      onClick={() => handleResetUserPassword(req.id)}
                      style={{
                        background: 'rgba(251,146,60,0.2)',
                        color: '#fb923c',
                        border: '1px solid rgba(251,146,60,0.4)',
                        whiteSpace: 'nowrap',
                        minWidth: '130px'
                      }}
                    >
                      🔓 Reset Password
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : viewMode === 'dashboard' ? (
          <div className="dashboard-view">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
              <h1 style={{ margin: 0 }}>Developer Statistics Overview</h1>
              <div className="input-group" style={{ maxWidth: '200px', marginBottom: 0 }}>
                <select
                  value={selectedPeriod}
                  onChange={e => setSelectedPeriod(e.target.value)}
                  className="glass"
                  style={{ padding: '8px', color: '#fff', cursor: 'pointer' }}
                >
                  <option value="All Time">All Time</option>
                  {EVALUATION_PERIODS.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            {stats ? (
              <>
                <div className="dashboard-grid">
                  <div className="stat-card glass" style={{ borderTop: '4px solid #38bdf8' }}>
                    <h3>Total Developers</h3>
                    <div className="value" style={{ color: '#38bdf8' }}>{stats.totalDevs}</div>
                  </div>
                  <div className="stat-card glass" style={{ borderTop: '4px solid #10b981' }}>
                    <h3>Average Score</h3>
                    <div className="value" style={{ color: '#10b981' }}>{stats.avgScore}</div>
                  </div>
                  <div className="stat-card glass" style={{ borderTop: '4px solid #f43f5e' }}>
                    <h3>Total Issues Logged</h3>
                    <div className="value" style={{ color: '#f43f5e' }}>
                      {stats.issueBreakdown?.reduce((sum, item) => sum + item.count, 0) || 0}
                    </div>
                  </div>
                </div>

                <div className="dashboard-row">
                  <div className="dashboard-panel glass">
                    <h3>Top Performers 🏆</h3>
                    <ul className="leaderboard-list">
                      {stats.topPerformers?.length > 0 ? stats.topPerformers.map(dev => (
                        <li key={`top-${dev.id}`}>
                          <span>{dev.name}</span>
                          <span className={`developer-score-badge ${getScoreClass(dev.score)}`}>{dev.score}</span>
                        </li>
                      )) : (
                        <div className="empty-state" style={{ padding: '20px' }}>No data</div>
                      )}
                    </ul>
                  </div>
                  <div className="dashboard-panel glass">
                    <h3>Needs Improvement ⚠️</h3>
                    <ul className="leaderboard-list">
                      {stats.needsImprovement?.length > 0 ? stats.needsImprovement.map(dev => (
                        <li key={`bottom-${dev.id}`}>
                          <span>{dev.name}</span>
                          <span className={`developer-score-badge ${getScoreClass(dev.score)}`}>{dev.score}</span>
                        </li>
                      )) : (
                        <div className="empty-state" style={{ padding: '20px' }}>No data</div>
                      )}
                    </ul>
                  </div>
                </div>

                <div className="dashboard-panel glass" style={{ marginTop: '24px' }}>
                  <h3>Issue Breakdown</h3>
                  {stats.issueBreakdown?.length > 0 ? (
                    <ul className="issue-breakdown-list">
                      {stats.issueBreakdown.map(issue => {
                        const maxCount = Math.max(...stats.issueBreakdown.map(i => i.count));
                        const percentage = (issue.count / maxCount) * 100;
                        return (
                          <li key={issue.issue_type}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span>{issue.issue_type}</span>
                              <span>{issue.count} occurrences</span>
                            </div>
                            <div className="progress-bar-container">
                              <div className="progress-bar-fill" style={{ width: `${percentage}%` }}></div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="empty-state" style={{ padding: '20px' }}>No issues logged yet.</div>
                  )}
                </div>
              </>
            ) : (
              <div className="empty-state glass">Loading statistics...</div>
            )}
          </div>
        ) : selectedDev ? (
          <>
            <div className="header" style={{ alignItems: 'center' }}>
              <div className="developer-info" style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
                  <h1 style={{ margin: 0 }}>{selectedDev.name}</h1>
                  {selectedDev.type && (
                    <span style={{
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '0.8rem',
                      fontWeight: 'bold',
                      background: `rgba(255,255,255,0.1)`,
                      color: getTypeColor(selectedDev.type),
                      border: `1px solid ${getTypeColor(selectedDev.type)}`
                    }}>
                      {selectedDev.type}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                  <button className="btn" style={{ padding: '6px 12px', fontSize: '0.85rem', background: 'rgba(255,255,255,0.1)' }} onClick={() => openDevModal(selectedDev)}>
                    Edit Dev
                  </button>
                  <button className="btn danger" style={{ padding: '6px 12px', fontSize: '0.85rem', background: 'rgba(244, 63, 94, 0.1)', color: 'var(--danger-color)' }} onClick={handleDeleteDeveloper}>
                    Delete Dev
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <div className="input-group" style={{ maxWidth: '200px', marginBottom: 0 }}>
                  <select
                    value={selectedPeriod}
                    onChange={e => setSelectedPeriod(e.target.value)}
                    className="glass"
                    style={{ padding: '8px', color: '#fff', cursor: 'pointer' }}
                  >
                    <option value="All Time">All Time</option>
                    {EVALUATION_PERIODS.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div className="score-display glass">
                  <div className={`score ${getScoreClass(
                    selectedPeriod === 'All Time'
                      ? selectedDev.score
                      : 100 - (selectedPeriod === 'All Time' ? mistakes : mistakes.filter(m => getEvaluationPeriod(m.date) === selectedPeriod)).reduce((sum, m) => sum + m.deduction, 0)
                  )}`}>
                    {selectedPeriod === 'All Time'
                      ? selectedDev.score
                      : 100 - (selectedPeriod === 'All Time' ? mistakes : mistakes.filter(m => getEvaluationPeriod(m.date) === selectedPeriod)).reduce((sum, m) => sum + m.deduction, 0)}
                  </div>
                  <div className="label">Score</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.25rem' }}>Evaluation Logs</h2>
              <button className="btn" onClick={() => openMistakeModal()}>+ Log Issue</button>
            </div>

            <div className="mistakes-container">
              {(() => {
                const filteredMistakes = selectedPeriod === 'All Time' ? mistakes : mistakes.filter(m => getEvaluationPeriod(m.date) === selectedPeriod);
                if (filteredMistakes.length === 0) {
                  return <div className="empty-state glass">No issues found for the selected period.</div>;
                }
                return filteredMistakes.map(m => (
                  <div key={m.id} className="mistake-card glass" style={{ position: 'relative' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <span style={{
                          fontSize: '0.7rem',
                          background: 'rgba(255,255,255,0.1)',
                          padding: '2px 8px',
                          borderRadius: '8px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px'
                        }}>
                          {m.issue_type || 'General'}
                        </span>
                        {m.reporter_email && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            by {formatReporterName(m.reporter_email)}
                          </span>
                        )}
                      </div>
                      <h4>{m.description}</h4>
                      <p>{new Date(m.date).toLocaleString()}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        className="mistake-deduction"
                        style={{
                          marginRight: '8px',
                          color: m.deduction < 0 ? 'var(--success-color)' : 'var(--danger-color)',
                          background: m.deduction < 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)'
                        }}
                      >
                        {m.deduction < 0 ? `+${Math.abs(m.deduction)} pts` : `-${m.deduction} pts`}
                      </div>
                      <button
                        className="btn"
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        onClick={() => openMistakeModal(m)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn danger"
                        style={{ padding: '6px 12px', fontSize: '0.8rem', background: 'rgba(244, 63, 94, 0.1)', color: 'var(--danger-color)' }}
                        onClick={() => handleDeleteMistake(m.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </>
        ) : (
          <div className="empty-state" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <h2>Select or add a developer to begin</h2>
          </div>
        )}
      </div>

      {/* Add/Edit Dev Modal */}
      {showDevModal && (
        <div className="modal-overlay">
          <div className="modal-content glass">
            <div className="modal-header">
              <h3>{editingDev ? 'Edit Developer' : 'Add Developer'}</h3>
              <button className="close-btn" onClick={() => setShowDevModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSaveDeveloper}>
              <div className="input-group">
                <label>Developer Name</label>
                <input
                  type="text"
                  value={newDevName}
                  onChange={e => setNewDevName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  autoFocus
                />
              </div>
              <div className="input-group">
                <label>Developer Email</label>
                <input
                  type="email"
                  value={newDevEmail}
                  onChange={e => setNewDevEmail(e.target.value)}
                  placeholder="jane.doe@ebeyonds.com"
                />
              </div>
              <div className="input-group">
                <label>Discipline Type</label>
                <select value={newDevType} onChange={e => setNewDevType(e.target.value)}>
                  <option value="Frontend">Frontend</option>
                  <option value="Backend">Backend</option>
                  <option value="QA">QA</option>
                </select>
              </div>
              <div className="input-group">
                <label>Assigned Admins</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '150px', overflowY: 'auto', background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  {admins.map(admin => (
                    <label key={admin.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0, fontSize: '0.9rem' }}>
                      <input
                        type="checkbox"
                        checked={selectedAdminIds.includes(admin.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedAdminIds([...selectedAdminIds, admin.id]);
                          } else {
                            setSelectedAdminIds(selectedAdminIds.filter(id => id !== admin.id));
                          }
                        }}
                      />
                      {admin.email} {admin.is_super_admin ? '(Super)' : ''}
                    </label>
                  ))}
                </div>
              </div>
              <button className="btn" type="submit" style={{ width: '100%' }}>
                {editingDev ? 'Save Changes' : 'Add Developer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Mistake Modal */}
      {showMistakeModal && (
        <div className="modal-overlay">
          <div className="modal-content glass">
            <div className="modal-header">
              <h3>{editingMistake ? 'Edit Evaluation' : `Log Evaluation for ${selectedDev?.name}`}</h3>
              <button className="close-btn" onClick={closeMistakeModal}>&times;</button>
            </div>
            <form onSubmit={handleSaveMistake}>
              <div className="input-group">
                <label>Category Type</label>
                <select value={mistakeType} onChange={e => {
                  const newType = e.target.value;
                  setMistakeType(newType);
                  if (CATEGORY_POINTS[newType] !== undefined) {
                    setMistakeDeduct(CATEGORY_POINTS[newType]);
                  } else if (newType === 'Innovation / Bonus') {
                    setMistakeDeduct(5);
                  } else if (newType === 'Other') {
                    setMistakeDeduct(2);
                  } else {
                    setMistakeDeduct(2);
                  }
                }}>
                  {Object.keys(CATEGORY_POINTS).map(cat => (
                    <option key={cat} value={cat}>
                      {cat} ({CATEGORY_POINTS[cat] < 0 ? `+${Math.abs(CATEGORY_POINTS[cat])}` : `-${CATEGORY_POINTS[cat]}`})
                    </option>
                  ))}
                  <option value="Innovation / Bonus">Innovation / Bonus</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="input-group">
                <label>Description</label>
                <input
                  type="text"
                  value={mistakeDesc}
                  onChange={e => setMistakeDesc(e.target.value)}
                  placeholder="e.g. Broke build in main branch"
                  autoFocus
                />
              </div>
              {(mistakeType === 'Other' || mistakeType === 'Innovation / Bonus') && (
                <div className="input-group">
                  <label>Points Impact {mistakeType === 'Innovation / Bonus' ? '(Enter number of points to add)' : '(Enter number of points to deduct)'}</label>
                  <input
                    type="number"
                    value={mistakeDeduct}
                    onChange={e => setMistakeDeduct(Number(e.target.value))}
                  />
                </div>
              )}
              <div className="input-group">
                <label>Date</label>
                <input
                  type="date"
                  value={mistakeDate}
                  onChange={e => setMistakeDate(e.target.value)}
                />
              </div>
              <button className="btn danger" type="submit" style={{ width: '100%' }}>
                {editingMistake ? 'Update Evaluation' : 'Log Evaluation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showPwdModal && (
        <div className="modal-overlay" style={{ zIndex: 3000 }}>
          <div className="modal-content glass" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3>Change Password</h3>
              <button className="close-btn" onClick={() => setShowPwdModal(false)}>&times;</button>
            </div>
            {pwdMsg && <p style={{ color: pwdMsg.includes('success') ? 'var(--success-color)' : 'var(--danger-color)', marginBottom: '16px' }}>{pwdMsg}</p>}
            <form onSubmit={handleChangePassword}>
              <div className="input-group">
                <label>New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  required
                  autoFocus
                />
              </div>
              <button className="btn" type="submit" style={{ width: '100%' }}>Update Password</button>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmModal.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 4000 }}>
          <div className="modal-content glass" style={{ maxWidth: '400px', textAlign: 'center' }}>
            <h3 style={{ marginBottom: '16px' }}>{confirmModal.title}</h3>
            <p style={{ marginBottom: '24px', color: 'var(--text-muted)' }}>{confirmModal.message}</p>
            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
              <button
                className="btn"
                style={{ background: 'rgba(255,255,255,0.1)', flex: 1 }}
                onClick={() => setConfirmModal({ isOpen: false })}
              >
                Cancel
              </button>
              <button
                className="btn danger"
                style={{ flex: 1 }}
                onClick={confirmModal.onConfirm}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
