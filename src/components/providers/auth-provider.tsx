'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useEffect, ReactNode } from 'react';

/**
 * AuthProvider component that intercepts 401/404/419 auth-related responses
 * and automatically logs out and redirects the user to the login page.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Save the original fetch function
    const originalFetch = window.fetch;

    // Override the global fetch
    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);

        // We check for auth-related failures (401=Unauthorized)
        const isAuthError = response.status === 401;

        if (isAuthError) {
          const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request).url;
          
          // Avoid interception for auth endpoints themselves to prevent infinite loops
          const isAuthAction = url.includes('/api/auth/logout') || 
                              url.includes('/api/auth/login') ||
                              url.includes('/api/auth/signup');

          // Only redirect if we are NOT already on the login page
          if (!isAuthAction && pathname !== '/login') {
            console.warn('[AuthProvider] Unauthorized request. Redirecting to login...');
            
            // Clean local session via API
            originalFetch('/api/auth/logout', { method: 'POST' }).finally(() => {
              router.push('/login');
              router.refresh();
            });
          }
        }

        return response;
      } catch (error) {
        throw error;
      }
    };

    // Cleanup: restore original fetch on unmount
    return () => {
      window.fetch = originalFetch;
    };
  }, [router, pathname]);

  return <>{children}</>;
}
