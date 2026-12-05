-- Store when a task enters Done so weekly reports measure completion rather than later edits.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Approximate historical completion using the last known update timestamp.
UPDATE tasks
SET completed_at = updated_at
WHERE status = 'done' AND completed_at IS NULL;

-- Keep task deletion events in the audit trail after deleting their task record.
ALTER TABLE activity_logs DROP CONSTRAINT IF EXISTS activity_logs_task_id_fkey;
ALTER TABLE activity_logs
  ADD CONSTRAINT activity_logs_task_id_fkey
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_completed_at
  ON tasks(completed_at DESC) WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_activity_actor_created
  ON activity_logs(actor_id, created_at DESC);
