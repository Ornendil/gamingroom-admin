// Keep one timer and one request, including across visibility changes.
export function startPolling({ request, isPaused, onError, document, delay = 5000 }) {
    let stopped = false;
    let inFlight = false;
    let timer;
    const poll = async () => {
        clearTimeout(timer);
        if (stopped || document.hidden || inFlight) return;
        inFlight = true;
        try {
            if (!isPaused()) await request();
        } catch (error) {
            onError(error);
        } finally {
            inFlight = false;
            if (!stopped && !document.hidden) timer = setTimeout(poll, delay);
        }
    };
    const visibilityChanged = () => {
        clearTimeout(timer);
        if (!document.hidden) void poll();
    };
    document.addEventListener('visibilitychange', visibilityChanged);
    void poll();
    return () => {
        stopped = true;
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', visibilityChanged);
    };
}
