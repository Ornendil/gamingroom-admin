import React, { useMemo, useState, useEffect } from 'react';
import './App.css';
import CalendarComponent from './components/CalendarComponent/CalendarComponent';
import LoginFormComponent from './components/LoginFormComponent/LoginFormComponent';
import ExampleSessions from './components/SessionComponent/ExampleSessions';
import useAuth from './components/useAuth';
import { logout, login } from './functions';

import { fetchTenant } from "./apiTenant";
import { buildSettingsFromTenant } from "./tenantSettings";
import { adminUrl } from './helpers/baseUrl';



const sessions = [
    // { "id": "0", "time_slot": "1", "navn": "Morten", "passord": "blyant", "status": "finished", "computer": "PC1" },
]

function App() {

    const { isLoggedIn, isLoading, status, message, retry, username } = useAuth();
    const [operationError, setOperationError] = useState('');
    useEffect(() => {
        const failed = event => setOperationError(event.detail);
        window.addEventListener('api-operation-failed', failed);
        return () => window.removeEventListener('api-operation-failed', failed);
    }, []);

    const [currentTime, setCurrentTime] = useState(new Date());

    const [tenant, setTenant] = useState(null);
    const [tenantError, setTenantError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        (async () => {
            try {
                const t = await fetchTenant();
                if (!cancelled) setTenant(t);
            } catch (e) {
                if (!cancelled) setTenantError(e.message || String(e));
            }
        })();

        return () => { cancelled = true; };
    }, []);

    const settings = useMemo(() => {
        if (!tenant) return null;
        return buildSettingsFromTenant(tenant);
    }, [tenant]);


    // Effect to update the current time every second
    useEffect(() => {
        const clockInterval = setInterval(() => {
            setCurrentTime(new Date()); // Update current time state
        }, 1000); // Update every second
        return () => clearInterval(clockInterval); // Clear interval on component unmount
    }, []);

    const handleLogin = async (username, password) => {
        await login(username, password);
        setOperationError('');
    };

    const handleLogout = () => {
        logout();
    };



    const tenantSlug = settings?.tenant?.slug;
    const fallbackLogo = adminUrl('/tenant-logos/logo.svg');
    const tenantLogo = tenantSlug ? adminUrl(`/tenant-logos/${tenantSlug}.svg`) : null;

    const [logoSrc, setLogoSrc] = useState(tenantLogo ?? fallbackLogo);

    useEffect(() => {
        // Try tenant logo first, fall back if missing
        if (!tenantLogo) {
            setLogoSrc(fallbackLogo);
            return;
        }
        setLogoSrc(tenantLogo);
    }, [fallbackLogo, tenantLogo]);



    // While loading, display a loading screen or a simple spinner
    if (isLoading) {
        return (
            <div className="App">
                <header className="App-header">
                    <h1>Gamingrom</h1>
                    <div>Laster…</div>
                </header>
            </div>
        );
    }

    if (status === 'unavailable') {
        return <div className="App" role="alert">
            <h1>Forbindelsen må kontrolleres</h1>
            <p>{message}</p><p>Oversikten er skjult fordi dataene kan være utdaterte.</p>
            <button onClick={retry}>Prøv igjen</button>
            <button onClick={handleLogout}>Logg ut</button>
        </div>;
    }

    if (isLoggedIn) {
        if (!settings) {
            return (
                <div className="App">
                    <header className="App-header">
                        <h1>Gamingrom</h1>
                        <div>Laster…</div>
                    </header>
                </div>
            );
        }

        return (
            <div className="App">
                <header className="App-header">
                    <div className='App-title'>

                        <img
                            className="App-logo"
                            src={logoSrc}
                            alt=''
                            onError={() => setLogoSrc(fallbackLogo)}
                        />
                        <div className='App-title-text'>
                            <h1>Gamingrom</h1>
                            {settings?.tenant?.displayName && (
                                <div style={{ fontSize: 16, opacity: 0.8 }}>
                                    {settings.tenant.displayName}
                                </div>
                            )}
                        </div>

                    </div>
                    <div className="clock">
                        {currentTime.toLocaleTimeString()}
                    </div>

                    {tenantError && <div style={{ color: "salmon" }}>{tenantError}</div>}

                    {settings ? (
                        <>
                            <ExampleSessions statuses={settings.statuses} />
                            <span>Innlogget som {username || "administrator"}</span>
                            <div className="button" onClick={handleLogout}>Logg ut</div>
                        </>
                    ) : (
                        <div>Laster tenant…</div>
                    )}
                </header>
                {operationError && <div role="alert">{operationError}<button onClick={() => setOperationError('')}>Lukk melding</button></div>}
                <CalendarComponent sessions={sessions} settings={settings} />
            </div>
        );
    } else {
        return (<div className="App"><LoginFormComponent onLogin={handleLogin} tenantLogo={tenantLogo} message={message} /></div>);
    }

}

export default App;
