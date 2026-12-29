import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/lms.models';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

export function roleGuard(allowedRole: UserRole): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const toast = inject(ToastService);

    // Wait for silent refresh initialization before deciding access in live mode.
    await auth.whenInitialized();

    const user = auth.currentUser();
    if (!user) {
      toast.info(
        'Sign in required',
        auth.isMockMode()
          ? 'Please sign in or pick a demo account to access this workspace.'
          : 'Please sign in to access this workspace.'
      );
      return router.createUrlTree(['/login']);
    }

    if (user.role !== allowedRole) {
      toast.warning(
        'Access restricted',
        `Your active session is ${user.role}. Redirecting to your workspace.`
      );
      return router.createUrlTree([auth.getDashboardHome(user.role)]);
    }

    return true;
  };
}
