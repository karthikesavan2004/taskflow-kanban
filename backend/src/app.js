import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'taskflow_dev_secret_change_me';
const VALID_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

export function createTaskStore() {
  let seq = 1;
  const tasks = [];
  const workspaces = new Map([
    ['ws_main', { id: 'ws_main', name: 'Engineering Sprint', members: new Set() }],
  ]);

  return {
    addMember(workspaceId, userId) {
      const ws = workspaces.get(workspaceId);
      if (!ws) return null;
      ws.members.add(userId);
      return ws;
    },
    isMember(workspaceId, userId) {
      const ws = workspaces.get(workspaceId);
      return Boolean(ws && ws.members.has(userId));
    },
    createTask(payload) {
      const task = {
        id: `task_${seq++}`,
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      tasks.push(task);
      return task;
    },
    listTasks(workspaceId, { status, priority } = {}) {
      return tasks.filter((t) => {
        if (t.workspaceId !== workspaceId) return false;
        if (status && t.status !== status) return false;
        if (priority && t.priority !== priority) return false;
        return true;
      });
    },
    updateTask(taskId, patch) {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return null;
      Object.assign(task, patch, { updatedAt: new Date().toISOString() });
      return task;
    },
    deleteTask(taskId) {
      const idx = tasks.findIndex((t) => t.id === taskId);
      if (idx === -1) return false;
      tasks.splice(idx, 1);
      return true;
    },
  };
}

export function createApp(store = createTaskStore()) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const requireAuth = (req, res, next) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authorization token required.' });
    }
    try {
      req.user = jwt.verify(header.slice(7), JWT_SECRET);
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
  };

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'taskflow-api' }));

  app.post('/api/auth/demo-token', (req, res) => {
    const { userId = 'usr_1', workspaceId = 'ws_main', role = 'member' } = req.body || {};
    store.addMember(workspaceId, userId);
    const token = jwt.sign({ sub: userId, role }, JWT_SECRET, { expiresIn: '2d' });
    return res.json({ token, userId, workspaceId, role });
  });

  app.get('/api/workspaces/:workspaceId/tasks', requireAuth, (req, res) => {
    const { workspaceId } = req.params;
    if (!store.isMember(workspaceId, req.user.sub)) {
      return res.status(403).json({ error: 'User is not a member of this workspace.' });
    }
    const items = store.listTasks(workspaceId, {
      status: req.query.status,
      priority: req.query.priority,
    });
    return res.json({ data: items });
  });

  app.post('/api/workspaces/:workspaceId/tasks', requireAuth, (req, res) => {
    const { workspaceId } = req.params;
    if (!store.isMember(workspaceId, req.user.sub)) {
      return res.status(403).json({ error: 'User is not a member of this workspace.' });
    }
    const { title, description = '', status = 'TODO', priority = 'MEDIUM', assigneeId = null } = req.body || {};
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    if (!VALID_STATUSES.includes(status) || !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Invalid status or priority value.' });
    }
    const task = store.createTask({
      title: title.trim(),
      description,
      status,
      priority,
      workspaceId,
      assigneeId,
      createdBy: req.user.sub,
    });
    return res.status(201).json({ data: task });
  });

  app.patch('/api/tasks/:taskId', requireAuth, (req, res) => {
    const { status, priority, title, description } = req.body || {};
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority value.' });
    }
    const patch = {};
    if (status) patch.status = status;
    if (priority) patch.priority = priority;
    if (title) patch.title = title.trim();
    if (description !== undefined) patch.description = description;

    const updated = store.updateTask(req.params.taskId, patch);
    if (!updated) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ data: updated });
  });

  app.delete('/api/tasks/:taskId', requireAuth, (req, res) => {
    if (req.user.role !== 'lead') {
      return res.status(403).json({ error: 'Only workspace leads can delete tasks.' });
    }
    const removed = store.deleteTask(req.params.taskId);
    if (!removed) return res.status(404).json({ error: 'Task not found.' });
    return res.status(204).end();
  });

  // Centralized error-handling middleware
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
  });

  return app;
}
