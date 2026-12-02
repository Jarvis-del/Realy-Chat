// the owner (group.admin) is always an admin; extra admins live in group.admins
export const isGroupOwner = (group, userId) => group?.admin?._id === userId;

export const isGroupAdmin = (group, userId) =>
  isGroupOwner(group, userId) || (group?.admins || []).some((a) => a._id === userId);
