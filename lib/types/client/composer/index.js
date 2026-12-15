import { jsx as _jsx } from "react/jsx-runtime";
import { useMemo, useSyncExternalStore } from 'react';
import { WORKSPACE_UI_API_ENDPOINTS } from "../../business-api.js";
import { NS } from "../workspace-ui-locales.js";
import { registerInputHistory } from "./InputHistoryDock.js";
function currentSessionId(state) {
    if (!state)
        return undefined;
    if (typeof state.current === 'string' && state.current !== '')
        return state.current;
    const byId = state.byId ?? {};
    for (const [id, row] of Object.entries(byId)) {
        if (row && (row.retainedBy?.mainView ?? 0) > 0)
            return row.id?.trim() || id;
    }
    return undefined;
}
import { initializeComposerWidth, observeHeroWidthHandles } from "./composer-width.js";
import { NewConversationSuggestions } from "./NewConversationSuggestions.js";
import { ComposerPredictionOverlay } from "./ComposerPredictionOverlay.js";
import { getPredictionSettingsState, observePredictionSettings, setHostPredictionAllowed, setPredictionYieldedTo, setSubPluginEnabled, subscribePredictionSettings, } from "./prediction-state.js";
import { createPredictionCoexistenceProbe } from "./prediction-coexistence.js";
import { NEW_CONVERSATION_STYLE } from "./new-conversation-style.js";
import { prefillNewConversation } from "./new-conversation-draft.js";
export const COMPOSER_ENHANCEMENT_STYLE_ID = 'wui-composer-enhancements-style';
function browserStorage() {
    try {
        return window.localStorage;
    }
    catch {
        return undefined;
    }
}
/** 探测宿主 workspace-ui-composer 子组件是否处于激活状态（遵循 fail-closed 契约） */
export async function checkComposerEnabled() {
    const status = await fetchComposerStatus();
    return status.enabled;
}
/**
 * 读取 Host 状态：子插件是否启用，以及站点级是否允许预测。
 * 网络/解析失败一律返回“全部关闭”，避免在宿主不可达时仍然悄悄花 token。
 */
export async function fetchComposerStatus() {
    try {
        const response = await fetch(WORKSPACE_UI_API_ENDPOINTS.composer, {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
        });
        if (!response.ok)
            return { enabled: false, prediction: false, reachable: false };
        const data = await response.json();
        const enabled = data?.enabled === true;
        // prediction 代表站点级配置允许与否（cordis.patch.yml 的 config.prediction），与子插件 enabled 解耦
        return { enabled, prediction: data?.prediction !== false, reachable: true };
    }
    catch {
        return { enabled: false, prediction: false, reachable: false };
    }
}
/** 注入 Composer 相关增强样式（新会话建议卡片） */
function installComposerStyles(doc = document) {
    const existing = doc.getElementById(COMPOSER_ENHANCEMENT_STYLE_ID);
    if (existing !== null)
        return () => { existing.remove(); };
    const style = doc.createElement('style');
    style.id = COMPOSER_ENHANCEMENT_STYLE_ID;
    style.textContent = `\n${NEW_CONVERSATION_STYLE}\n`;
    (doc.head ?? doc.documentElement).appendChild(style);
    return () => { if (style.parentNode !== null)
        style.remove(); };
}
/**
 * 启动并管理 Composer 输入框核心增强能力：
 * 1. 终端风格输入历史记录与召回 (↑/↓)
 * 2. 输入框宽度初始化与拖拽手柄
 * 3. 新建会话建议卡片
 *
 * 当子插件关闭时，所有增强功能彻底注销并恢复 DSH 官方原生输入区。
 */
/** 与外部预测插件共存探测的最小间隔：清单读取走 Remote，不必每 15 秒一次。 */
const COEXISTENCE_PROBE_INTERVAL_MS = 60_000;
export function observeComposerEnhancements(ctx) {
    let disposed = false;
    let cleanActive;
    // 子插件停用或端点缺失（404）时退避轮询：15s → 30s → 60s 后停止，
    // focus / 设置打开 / 页面重新可见时重置，避免无限刷 404。
    const POLL_DELAYS = [15_000, 30_000, 60_000];
    let pollFailures = 0;
    let pollTimer;
    const clearPollTimer = () => {
        if (pollTimer !== undefined) {
            clearTimeout(pollTimer);
            pollTimer = undefined;
        }
    };
    const schedulePoll = () => {
        if (disposed || pollTimer !== undefined)
            return;
        if (pollFailures >= POLL_DELAYS.length)
            return;
        const delay = POLL_DELAYS[pollFailures];
        pollTimer = setTimeout(() => {
            pollTimer = undefined;
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible')
                return;
            void sync().then(() => schedulePoll());
        }, delay);
    };
    // 共存探测：让位给已启用的 dsh-composer-predictions，避免重复请求与 Tab 键争用
    const probeCoexistence = createPredictionCoexistenceProbe(ctx);
    let coexistenceCheckedAt = 0;
    let coexistenceInflight = false;
    const syncCoexistence = async (force = false) => {
        if (disposed || coexistenceInflight)
            return;
        const now = Date.now();
        if (!force && now - coexistenceCheckedAt < COEXISTENCE_PROBE_INTERVAL_MS)
            return;
        coexistenceCheckedAt = now;
        coexistenceInflight = true;
        try {
            setPredictionYieldedTo(await probeCoexistence());
        }
        finally {
            coexistenceInflight = false;
        }
    };
    const activate = () => {
        const cleaners = [];
        const t = ctx.locale.bind(NS);
        // 1. 注入增强样式
        cleaners.push(installComposerStyles(document));
        // 2. 初始化最适输入框宽度
        const storage = browserStorage();
        if (storage)
            initializeComposerWidth(storage);
        // 3. 首页宽度拖拽手柄
        cleaners.push(observeHeroWidthHandles(t('home.resizeInput')));
        // 4. 输入历史与新建会话建议卡片。
        // 根插件不能把 conversation / inputTriggers 写成必需注入：本插件先提供 uiWorkspace，
        // conversation 又等待 uiWorkspace，根级必需注入会形成等待环。这里直接注册插槽，
        // 组件内部用 ctx.get 懒取服务；服务未就绪时组件自然渲染为空。
        const stopHistory = registerInputHistory(ctx);
        cleaners.push(stopHistory);
        function SuggestionsDock(props) {
            const rawSession = props?.session;
            const sessions = ctx.get('sessions');
            const conversation = ctx.get('conversation');
            const sessionId = rawSession?.sessionId ?? rawSession?.id
                ?? currentSessionId(sessions?.list?.getSnapshot());
            const binding = sessionId !== undefined && sessions !== undefined
                ? sessions.binding(sessionId)
                : undefined;
            const input = binding?.ctx !== undefined && conversation !== undefined
                ? conversation.input.for(binding.ctx)
                : undefined;
            const draftSource = useMemo(() => ({
                getSnapshot: () => {
                    if (!input)
                        return false;
                    const state = input.state.getSnapshot();
                    return state.draft.trim().length > 0 || state.attachmentIds.length > 0;
                },
                subscribe: (onChange) => input?.state.subscribe(onChange) ?? (() => { }),
            }), [input]);
            return (_jsx(NewConversationSuggestions, { t: t, prefill: (text) => prefillNewConversation(input, text), draftSource: draftSource }));
        }
        cleaners.push(ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
            name: 'conversation.input.dock',
            id: 'workspace-ui-home-suggestions',
            order: -100,
            locale: NS,
        }, SuggestionsDock)));
        // 6. 智能输入预测与行内续写 (挂载于 conversation.input.overlay 插槽)
        // `enabled` 由设置页开关与 Host 站点级配置共同决定；关闭时 overlay 自身中止请求并清空 ghost，
        // 这里保留插槽注册以避免反复装卸 React 子树造成输入框抖动。
        function PredictionSlot(props) {
            const prediction = useSyncExternalStore(subscribePredictionSettings, getPredictionSettingsState, getPredictionSettingsState);
            return (_jsx(ComposerPredictionOverlay, { ...props, enabled: prediction.enabled, mode: prediction.mode, nextEnabled: prediction.nextEnabled, continueEnabled: prediction.continueEnabled, ctx: ctx, t: t }));
        }
        const unregisterPrediction = ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
            name: 'conversation.input.overlay',
            id: 'workspace-ui-composer-prediction',
            order: 50,
            locale: NS,
        }, PredictionSlot));
        cleaners.push(unregisterPrediction);
        cleaners.push(observePredictionSettings());
        return () => {
            for (const clean of cleaners.reverse()) {
                try {
                    clean();
                }
                catch { /* ignore */ }
            }
            // 深度清理 DOM 中自建的原生手柄，确保彻底回退
            // 注意：.wui-home-suggestions 是 React Portal 挂载的节点，其生命周期由 React 完全托管。
            // unregisterSuggestions() 会触发 React 卸载 portal，严禁在此手动 el.remove()，
            // 否则会导致 React 在提交卸载阶段因 parentNode 为空而抛出 NotFoundError (Issue #74)。
            if (typeof document !== 'undefined') {
                document.querySelectorAll('[data-wui-width-handle]').forEach(el => el.remove());
            }
        };
    };
    const sync = async () => {
        if (disposed)
            return;
        const status = await fetchComposerStatus();
        if (disposed)
            return;
        pollFailures = status.reachable ? 0 : Math.min(pollFailures + 1, POLL_DELAYS.length);
        // 同步子插件启用态：与主题卡片一致，未启用时设置面板整卡不渲染
        setSubPluginEnabled(status.enabled);
        // 站点级配置先行落地：用户开关只能在其为真时生效
        setHostPredictionAllowed(status.prediction);
        // 共存让位：外部预测插件启用时不发预测请求，也不渲染 ghost
        void syncCoexistence();
        if (status.enabled) {
            if (!cleanActive)
                cleanActive = activate();
        }
        else {
            cleanActive?.();
            cleanActive = undefined;
        }
    };
    const syncNow = () => {
        pollFailures = 0;
        clearPollTimer();
        void sync().then(() => schedulePoll());
    };
    // 首帧立即同步激活，确保输入框美化样式与能力零延迟常驻，不出现未美化闪烁
    cleanActive = activate();
    void sync().then(() => schedulePoll());
    void syncCoexistence(true);
    // 1. 窗口重新获得焦点时同步（共存探测同时强制刷新，插件启停后无需刷新页面）
    const onFocus = () => { syncNow(); void syncCoexistence(true); };
    if (typeof window !== 'undefined') {
        window.addEventListener('focus', onFocus);
    }
    const onVisibilityChange = () => {
        if (disposed)
            return;
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
            syncNow();
        }
    };
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
    }
    // 2. 观察设置弹层的打开或关闭，第一时间响应子组件开关切换
    let observer;
    if (typeof document !== 'undefined') {
        observer = new MutationObserver(mutations => {
            for (const mutation of mutations) {
                if (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) {
                    for (const node of [...mutation.addedNodes, ...mutation.removedNodes]) {
                        if (node instanceof HTMLElement) {
                            if (node.getAttribute('data-shortcut-modal') === 'settings' || node.querySelector?.('[data-shortcut-modal="settings"]')) {
                                syncNow();
                                // 打开设置卡片时强制复核共存态，避免 60 秒节流让提示滞后
                                void syncCoexistence(true);
                                return;
                            }
                        }
                    }
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }
    // 3. 周期性轻量探活（退避，见 schedulePoll），窗口不可见时暂停
    schedulePoll();
    return () => {
        disposed = true;
        if (typeof window !== 'undefined') {
            window.removeEventListener('focus', onFocus);
        }
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        observer?.disconnect();
        clearPollTimer();
        cleanActive?.();
        cleanActive = undefined;
    };
}
//# sourceMappingURL=index.js.map