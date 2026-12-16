import type { Context as ClientContext } from '@deepseek-ai/cordis';
export declare function isSessionActionHosted(): boolean;
export declare function setSessionActionHosted(next: boolean): void;
export declare function subscribeSessionActionHosted(listener: () => void): () => void;
export declare function resolveStartSession(ctx: ClientContext): (() => Promise<void> | void) | undefined;
//# sourceMappingURL=session-action-host.d.ts.map