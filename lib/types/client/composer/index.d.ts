import type { Context } from '@deepseek-ai/cordis';
export declare const COMPOSER_ENHANCEMENT_STYLE_ID = "wui-composer-enhancements-style";
/** 探测宿主 workspace-ui-composer 子组件是否处于激活状态（遵循 fail-closed 契约） */
export declare function checkComposerEnabled(): Promise<boolean>;
/**
 * 读取 Host 状态：子插件是否启用，以及站点级是否允许预测。
 * 网络/解析失败一律返回“全部关闭”，避免在宿主不可达时仍然悄悄花 token。
 */
export declare function fetchComposerStatus(): Promise<{
    enabled: boolean;
    prediction: boolean;
    reachable: boolean;
}>;
export declare function observeComposerEnhancements(ctx: Context): () => void;
//# sourceMappingURL=index.d.ts.map