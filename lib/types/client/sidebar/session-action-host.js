/**
 * Whether the host declared the `sidebar.session.action` HOC slot and our
 * occupant currently replaces the native new-session button in place.
 * When true the standalone nav must not draw a second new-session row.
 */
let hosted = false;
const listeners = new Set();
export function isSessionActionHosted() {
    return hosted;
}
export function setSessionActionHosted(next) {
    if (hosted === next)
        return;
    hosted = next;
    for (const listener of listeners) {
        try {
            listener();
        }
        catch {
            // ignore listener failures
        }
    }
}
export function subscribeSessionActionHosted(listener) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
export function resolveStartSession(ctx) {
    try {
        const uiWorkspace = (ctx.get?.('uiWorkspace') ?? ctx?.uiWorkspace);
        return typeof uiWorkspace?.startSession === 'function' ? () => uiWorkspace.startSession() : undefined;
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=session-action-host.js.map