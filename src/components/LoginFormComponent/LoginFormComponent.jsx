import React, { useEffect, useState } from 'react';
import styles from './LoginFormComponent.module.css';
import { adminUrl } from '../../helpers/baseUrl';

function LoginFormComponent({ onLogin, tenantLogo, message }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submitting) return;
        setError(''); setSubmitting(true);
        try { await onLogin(username, password); }
        catch (error) { setError(error.message || 'Kunne ikke logge inn.'); }
        finally { setSubmitting(false); }
    };

    const fallbackLogo = adminUrl('/tenant-logos/logo.svg');
    const [logoSrc, setLogoSrc] = useState(tenantLogo ?? fallbackLogo);

    useEffect(() => {
        setLogoSrc(tenantLogo ?? fallbackLogo);
    }, [fallbackLogo, tenantLogo]);

    return (
        <form onSubmit={handleSubmit} id={styles.loginForm} className={styles.form}>
            <img
                className={styles.loginLogo}
                src={logoSrc}
                alt=''
                onError={() => setLogoSrc(fallbackLogo)}
            />
            <h1>Gamingrom Admin</h1>
            {(error || message) && <p role="alert">{error || message}</p>}
            <p>Kontroller at brukernavnet gjelder denne skranken.</p>
            <input
                type="text" name="username" autoComplete="username" aria-label="Brukernavn" required
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
            />
            <input
                type="password" name="password" autoComplete="current-password" aria-label="Passord" required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" disabled={submitting}>{submitting ? "Logger inn…" : "Logg inn"}</button>
        </form>
    );
}

export default LoginFormComponent;
