import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('TaskFlow Kanban RBAC, Task Creation, and Status Transition', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const memberRes = await fetch(`${baseUrl}/api/auth/demo-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'dev_1', workspaceId: 'ws_main', role: 'member' }),
    });
    const { token: memberToken } = await memberRes.json();

    const createRes = await fetch(`${baseUrl}/api/workspaces/ws_main/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ title: 'Implement JWT Auth', priority: 'HIGH' }),
    });
    assert.equal(createRes.status, 201);
    const { data: task } = await createRes.json();

    const moveRes = await fetch(`${baseUrl}/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ status: 'IN_PROGRESS' }),
    });
    assert.equal(moveRes.status, 200);
    const { data: moved } = await moveRes.json();
    assert.equal(moved.status, 'IN_PROGRESS');

    // Member cannot delete tasks (403 RBAC)
    const delFail = await fetch(`${baseUrl}/api/tasks/${task.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(delFail.status, 403);
  } finally {
    server.close();
  }
});
