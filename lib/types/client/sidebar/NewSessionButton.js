import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives';
import { MessageSquarePlus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
const IconNewChat = primitives.IconNewChatOutlineMedium ??
    primitives.IconNewChatOutlineRegular ??
    MessageSquarePlus;
const Tooltip = primitives.Tooltip;
const ShortcutKeys = primitives.ShortcutKeys;
export function getNewSessionShortcut() {
    if (typeof document === 'undefined')
        return {};
    const btn = document.querySelector('button[class*="newSession"]');
    const aria = btn?.getAttribute('aria-keyshortcuts') || undefined;
    if (!aria) {
        const isMac = typeof navigator !== 'undefined' &&
            /Mac|iPhone|iPod|iPad/i.test(navigator.platform || navigator.userAgent);
        return isMac
            ? { aria: '⌥⌘N', keys: ['⌥', '⌘', 'N'] }
            : { aria: 'Ctrl+Alt+N', keys: ['Ctrl', 'Alt', 'N'] };
    }
    const keys = aria
        .split('+')
        .map(k => {
        const lower = k.trim().toLowerCase();
        if (lower === 'control')
            return 'Ctrl';
        if (lower === 'alt')
            return 'Alt';
        if (lower === 'shift')
            return 'Shift';
        if (lower === 'meta' || lower === 'command')
            return '⌘';
        return k.trim();
    });
    return { aria, keys };
}
/** Shared new-session starter: prefers ctx.uiWorkspace.startSession, falls back to the native button. */
export function useStartSession(ctx) {
    const [starting, setStarting] = useState(false);
    const startSession = useCallback(async () => {
        if (starting)
            return;
        setStarting(true);
        try {
            const uiWorkspace = (ctx.get?.('uiWorkspace') ?? ctx?.uiWorkspace);
            if (typeof uiWorkspace?.startSession === 'function') {
                await Promise.resolve(uiWorkspace.startSession());
            }
            else {
                // 回退触发原生隐藏按钮
                const nativeNewSession = document.querySelector('button[class*="newSession"]');
                nativeNewSession?.click();
            }
        }
        catch (err) {
            console.warn('startSession failed:', err);
        }
        finally {
            setStarting(false);
        }
    }, [ctx, starting]);
    return { starting, startSession };
}
export const NewSessionButton = ({ ctx, label }) => {
    const { starting, startSession } = useStartSession(ctx);
    const shortcut = useMemo(() => getNewSessionShortcut(), []);
    const button = (_jsxs("button", { type: "button", className: "wui-sb-row wui-sb-new-session-row", "aria-label": label, "aria-keyshortcuts": shortcut.aria, "aria-disabled": starting, onClick: startSession, onKeyDown: e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                void startSession();
            }
        }, children: [_jsx("span", { className: "wui-sb-glyph", "aria-hidden": "true", children: _jsx(IconNewChat, { size: 16 }) }), _jsx("span", { className: "wui-sb-title", children: label }), ShortcutKeys && shortcut.keys && shortcut.keys.length > 0 && (_jsx("span", { className: "wui-sb-shortcut", "aria-hidden": "true", children: _jsx(ShortcutKeys, { keys: shortcut.keys }) }))] }));
    return Tooltip ? (_jsx(Tooltip, { label: label, shortcutKeys: shortcut.keys, delayMs: 500, side: "right", children: button })) : (button);
};
//# sourceMappingURL=NewSessionButton.js.map