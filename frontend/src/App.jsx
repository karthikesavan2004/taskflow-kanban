import React, { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
const COLUMNS = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];

export default function App() {
  const [token, setToken] = useState('');
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('MEDIUM');

  useEffect(() => {
    fetch(`${API_URL}/api/auth/demo-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'karthik', workspaceId: 'ws_main', role: 'lead' }),
    })
      .then((r) => r.json())
      .then((d) => setToken(d.token));
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/workspaces/ws_main/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setTasks(d.data || []));
  }, [token]);

  const addTask = async (e) => {
    e.preventDefault();
    if (!title.trim() || !token) return;
    const res = await fetch(`${API_URL}/api/workspaces/ws_main/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title, priority }),
    });
    if (res.ok) {
      const { data } = await res.json();
      setTasks((prev) => [...prev, data]);
      setTitle('');
    }
  };

  const moveTask = async (taskId, nextStatus) => {
    const res = await fetch(`${API_URL}/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const { data } = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === taskId ? data : t)));
    }
  };

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>TaskFlow Kanban Board</h1>
      <form onSubmit={addTask} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input placeholder="New task title..." value={title} onChange={(e) => setTitle(e.target.value)} />
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="LOW">LOW</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="HIGH">HIGH</option>
        </select>
        <button type="submit">Add Task</button>
      </form>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        {COLUMNS.map((col) => (
          <section key={col} style={{ background: '#f7f8fa', padding: 12, borderRadius: 8 }}>
            <h3>{col.replace('_', ' ')}</h3>
            {tasks
              .filter((t) => t.status === col)
              .map((t) => (
                <article key={t.id} style={{ background: '#fff', padding: 10, borderRadius: 6, marginBottom: 8 }}>
                  <strong>{t.title}</strong>
                  <p style={{ fontSize: 12, margin: '4px 0' }}>Priority: {t.priority}</p>
                  <select value={t.status} onChange={(e) => moveTask(t.id, e.target.value)}>
                    {COLUMNS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </article>
              ))}
          </section>
        ))}
      </div>
    </main>
  );
}
