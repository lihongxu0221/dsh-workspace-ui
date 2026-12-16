import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type FC } from 'react';
export declare function getNewSessionShortcut(): {
    aria?: string;
    keys?: string[];
};
/** Shared new-session starter: prefers ctx.uiWorkspace.startSession, falls back to the native button. */
export declare function useStartSession(ctx: ClientContext): {
    starting: boolean;
    startSession: () => Promise<void>;
};
export declare const NewSessionButton: FC<{
    ctx: ClientContext;
    label: string;
}>;
//# sourceMappingURL=NewSessionButton.d.ts.map