import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type FC, type ReactNode } from 'react';
type SessionActionProps = {
    wide?: boolean;
    children?: ReactNode;
    t?: (key: string, fallback?: string) => string;
};
/**
 * HOC occupant for `sidebar.session.action` (DSH 0.2.3-alpha.4+ / Codex UI 2.4.8 #116).
 * Replaces only the native new-session button in the expanded sidebar; third-party
 * occupants wrap this layer and stay visible in the same row. Returns `children`
 * when collapsed, when our sidebar plugin is inactive, or when no starter exists.
 */
export declare function createSessionActionLayer(ctx: ClientContext): FC<SessionActionProps>;
export {};
//# sourceMappingURL=session-action.d.ts.map