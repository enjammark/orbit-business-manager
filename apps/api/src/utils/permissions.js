export function taskPermissions(user, task) {
  const userId = Number(user?.id);
  const validUserId = Number.isSafeInteger(userId) && userId > 0;
  const isProjectOwner = validUserId
    && user?.role === "owner"
    && Number(task?.owner_id) === userId;
  const isAssignee = validUserId
    && Number(task?.assignee_id) === userId;

  return {
    isProjectOwner,
    isAssignee,
    canRead: isProjectOwner || isAssignee,
    canChangeStatus: isProjectOwner || isAssignee,
    canManageDetails: isProjectOwner
  };
}
