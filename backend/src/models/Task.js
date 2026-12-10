import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: { type: String, enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'], default: 'TODO', index: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
    workspaceId: { type: String, required: true, index: true },
    assigneeId: { type: String, default: null },
    createdBy: { type: String, required: true },
  },
  { timestamps: true }
);

export const TaskModel = mongoose.models.Task || mongoose.model('Task', taskSchema);
