import { useEffect, useState } from 'react';
import { authClient } from '../functions';

function useAuth() {
    const [state, setState] = useState(authClient.getState());
    useEffect(() => {
        const update = () => setState(authClient.getState());
        window.addEventListener('auth-state-changed', update);
        let lastCheck = 0;
        const verify = () => {
            lastCheck = Date.now();
            return authClient.refresh().catch(() => {});
        };
        const wake = () => { if (!document.hidden && Date.now() - lastCheck >= 30_000 && authClient.getState().status !== 'anonymous') verify(); };
        const storageChanged = event => {
            const subject = token => {
                try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; }
                catch { return null; }
            };
            if (event.key === null || (event.key === 'accessToken' &&
                (!event.newValue || subject(event.oldValue) !== subject(event.newValue)))) authClient.sessionChanged();
        };
        verify();
        // Also checks CSRF/session health while the calendar is being edited.
        const timer = setInterval(() => {
            if (authClient.getState().status !== 'anonymous') verify();
        }, 60_000);
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('online', wake);
        window.addEventListener('storage', storageChanged);
        return () => {
            clearInterval(timer);
            window.removeEventListener('auth-state-changed', update);
            document.removeEventListener('visibilitychange', wake);
            window.removeEventListener('online', wake);
            window.removeEventListener('storage', storageChanged);
        };
    }, []);
    return { ...state, isLoggedIn: state.status === 'authenticated', isLoading: state.status === 'checking',
        retry: () => authClient.refresh().catch(() => {}) };
}
export default useAuth;
