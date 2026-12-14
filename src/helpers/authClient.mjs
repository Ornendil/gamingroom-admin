export function createAuthClient({ fetch, storage, url, notify = () => {} }) {
    const transport = (address, options) => fetch(address, { ...options, signal: AbortSignal.timeout(15_000) });
    let state = { status: 'checking', message: '' };
    let username = '';
    let generation = 0;
    let refreshing;
    const publish = (status, message = '') => { state = { status, message, username: status === 'authenticated' ? username : '' }; notify(state); };
    const clear = () => { storage.removeItem('accessToken'); storage.removeItem('csrfToken'); };
    const unavailable = () => publish('unavailable', 'Kan ikke bekrefte tilgang eller oppdatere data. Ingen endringer kan gjøres nå.');
    const expired = () => { generation++; clear(); publish('anonymous', 'Innloggingen er utløpt. Logg inn igjen.'); };
    const store = data => {
        if (!data?.accessToken || !data?.csrfToken) throw new Error('Ufullstendig innloggingssvar.');
        username = data.username || '';
        storage.setItem('accessToken', data.accessToken);
        storage.setItem('csrfToken', data.csrfToken);
    };
    const refresh = () => {
        if (refreshing) return refreshing;
        const version = generation;
        const operation = (async () => {
            try {
                const response = await transport(url('/api/refresh/'), { method: 'POST', credentials: 'include' });
                if (version !== generation) throw new Error('Innloggingen er endret.');
                if (response.status === 401) { expired(); throw new Error('Logg inn igjen.'); }
                if (!response.ok) throw new Error('Kunne ikke fornye innloggingen.');
                const data = await response.json();
                if (version !== generation) throw new Error('Innloggingen er endret.');
                store(data);
                publish('authenticated');
                return data;
            } catch (error) {
                if (version === generation) unavailable();
                throw error;
            }
        })();
        refreshing = operation;
        operation.finally(() => { if (refreshing === operation) refreshing = undefined; }).catch(() => {});
        return operation;
    };
    const login = async (username, password) => {
        const version = ++generation;
        refreshing = undefined;
        clear();
        const response = await transport(url('/api/login/'), {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ username, password }),
        });
        if (!response.ok) throw new Error(response.status === 401 ? 'Feil brukernavn eller passord.' : 'Kunne ikke logge inn. Prøv igjen.');
        const data = await response.json();
        if (version !== generation) throw new Error('Innloggingen er endret.');
        store(data); publish('authenticated'); return data;
    };
    const logout = async () => {
        const version = ++generation;
        refreshing = undefined;
        clear(); publish('anonymous');
        // Always remove the local UI, even if the server cannot be reached.
        try {
            const response = await transport(url('/api/logout/'), { method: 'POST', credentials: 'include' });
            if (!response.ok) throw Error('logout');
        } catch {
            if (version === generation) publish('anonymous', 'Du er logget ut av panelet, men serveren kunne ikke bekrefte utlogging. Lukk nettleseren eller prøv igjen når forbindelsen er tilbake.');
        }
    };
    const request = async (endpoint, data = {}, method = 'POST', additionalHeaders = {}) => {
        if (state.status !== 'authenticated') throw new Error('Tilgangen må bekreftes før du kan gjøre endringer.');
        const version = generation;
        const send = () => transport(url(`/api/${endpoint}/${method === 'GET' ? '?' + new URLSearchParams(data) : ''}`), {
            method, credentials: 'include',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...additionalHeaders,
                Authorization: `Bearer ${storage.getItem('accessToken')}`,
                'X-CSRF-Token': storage.getItem('csrfToken') || '' },
            body: method === 'POST' ? new URLSearchParams(data).toString() : undefined,
        });
        let response;
        let result;
        try {
            response = await send();
            result = await response.json();
            if (version !== generation) throw new Error('Innloggingen er endret.');
            // Both failures occur before a mutation. Never retry a network error or 5xx.
            if (response.status === 401 || (response.status === 403 && result.message === 'CSRF token validation failed')) {
                await refresh();
                if (version !== generation) throw new Error('Innloggingen er endret.');
                response = await send(); result = await response.json();
            }
        } catch (error) {
            if (version === generation && method === 'GET') unavailable();
            throw error;
        }
        if (version !== generation) throw new Error('Innloggingen er endret.');
        if (response.status === 401 || (response.status === 403 && result.message === 'CSRF token validation failed')) expired();
        if (!response.ok) {
            if (method === 'GET' && response.status !== 401 && state.status !== 'anonymous') unavailable();
            throw new Error(response.status === 401 ? 'Innloggingen er utløpt.' : 'Endringen ble ikke bekreftet. ' + (result.message || 'Prøv igjen.'));
        }
        return result;
    };
    return { refresh, login, logout, request, getState: () => state,
        sessionChanged: () => { generation++; refreshing = undefined; publish('anonymous', 'Innloggingen ble endret i en annen fane. Last inn siden for å fortsette.'); } };
}
