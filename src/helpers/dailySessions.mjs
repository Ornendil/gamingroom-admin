// Input is the API's complete list for today, including finished reservations.
export function playerKey(session) {
    const normalize = value => String(value ?? '').normalize('NFC').trim().toLocaleLowerCase('nb-NO');
    const name = normalize(session.navn);
    return name ? JSON.stringify([normalize(session.lnr), name]) : null;
}

export function countDailySessions(sessions) {
    const counts = new Map();
    for (const session of sessions) {
        const key = playerKey(session);
        if (key !== null) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
}

export function dailySessionLimit(value) {
    return Number.isInteger(value) && value > 0 ? value : 2;
}
