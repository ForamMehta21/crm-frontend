// Roles: 'superadmin' (all businesses), 'admin' and 'agent' (one business)
export const isSuperAdmin = (admin) => admin?.role === 'superadmin';

// Admin screens are open to business admins and the super admin
export const isAdminLike = (admin) => admin?.role === 'admin' || admin?.role === 'superadmin';

export const roleLabel = (role) =>
  ({ superadmin: 'Super Admin', admin: 'Administrator', agent: 'Agent' }[role] || 'Agent');
