export function destinationForProfile(profile) {
  switch (profile?.role) {
    case 'admin': return 'AdminDashboard';
    case 'coordinator': return 'CoordinatorDashboard';
    case 'supervisor': return 'SupervisorDashboard';
    case 'student':
      if (profile.passwordChangeRequired) return 'ChangePassword';
      // Every student lands on the dashboard; unapproved students see their application status there.
      return 'StudentDashboard';
    default: return null;
  }
}
