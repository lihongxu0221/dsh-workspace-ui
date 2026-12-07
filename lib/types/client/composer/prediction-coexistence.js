/**
 * 与外部预测插件 `dsh-composer-predictions` 的共存让位。
 *
 * 背景：本插件的预测 Host 半边移植自该插件，两者同时启用会出现
 * 重复的辅助模型请求与 `Tab` 键争用（参考插件 2.4.17 / Issue #130）。
 *
 * 设计约束：
 * - **只读探测**：通过宿主的 `remote.pluginInventory.list()` 读取 Loader 条目，
 *   不自己维护插件清单，也不写入任何 profile 配置；
 * - **fail-open**：宿主没有该 Remote、探测抛错、或快照结构不认识时一律视为
 *   「没有共存插件」，保持本插件原有行为，绝不因为探测失败而静默关闭预测；
 * - **只看顶层 entries**：agent preset 的 composition 行属于预设作用域，
 *   不代表当前 profile 启用，故不参与判定。
 */
/** 需要让位的外部预测插件模块名。 */
export const COEXISTING_PREDICTION_PLUGIN = 'dsh-composer-predictions';
/** 匹配裸包名、带 scope 的包名，以及带子路径入口的模块名。 */
const MODULE_MATCH = /(?:^|[/@])dsh-composer-predictions(?:$|[/@])/u;
/**
 * 从插件清单快照里挑出已启用的共存插件模块名。
 * @param snapshot `remote.pluginInventory.list()` 的返回值（结构未知时安全返回 null）
 * @returns 命中的模块名，或 `null`
 */
export function coexistingPredictionPlugin(snapshot) {
    if (snapshot === null || typeof snapshot !== 'object')
        return null;
    const entries = snapshot.entries;
    if (!Array.isArray(entries))
        return null;
    for (const entry of entries) {
        if (entry === null || typeof entry !== 'object')
            continue;
        const row = entry;
        if (typeof row.moduleName !== 'string' || row.moduleName === '')
            continue;
        // 停用（含被祖先 group 停用）的条目不构成共存
        if (row.enabled === false)
            continue;
        if (!MODULE_MATCH.test(row.moduleName))
            continue;
        return row.moduleName;
    }
    return null;
}
/**
 * 生成一个探测函数；每次调用都重新读取宿主清单，便于插件启停后自动恢复。
 * @param ctx 客户端插件上下文（只需要 `remote.pluginInventory.list`）
 */
export function createPredictionCoexistenceProbe(ctx) {
    return async () => {
        try {
            const inventory = ctx?.remote?.pluginInventory;
            if (inventory === undefined || inventory === null || typeof inventory.list !== 'function')
                return null;
            return coexistingPredictionPlugin(await inventory.list());
        }
        catch {
            // 探测失败按「无共存」处理：宁可不让位，也不要无故关掉用户的预测
            return null;
        }
    };
}
//# sourceMappingURL=prediction-coexistence.js.map