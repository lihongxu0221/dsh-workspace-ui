/**
 * 预测候选的「逐字回声」判定。
 *
 * 模型偶尔把最近一条助手回复整行照抄成候选（参考插件 2.4.17 修复同类问题）。
 * 这类候选对用户毫无价值，且会让 ghost 文本与上方内容重复。
 *
 * 判定刻意保守：
 * - 只比较**长度不低于 `ECHO_MIN_CHARS`** 的助手行，短句（「好的」「已完成」）仍可作为候选；
 * - 比较前统一小写、折叠空白、去掉行尾标点，避免因标点或空格差异漏判；
 * - 只做整行相等判定，不做模糊相似度，避免误杀「同一结论换种说法」。
 */
/** 参与回声比较的最短字符数；低于此长度的助手行不参与。 */
export const ECHO_MIN_CHARS = 60;
/** 单个候选最多比对多少条助手行，防止超长会话拖慢热路径。 */
const ECHO_LIMIT = 200;
/** 归一化一行文本：折叠空白、去掉行尾标点、转小写。 */
export function echoIdentity(text) {
    return text
        .replace(/\s+/gu, ' ')
        .trim()
        .replace(/[.:!?;,，。！？；、]+$/u, '')
        .trim()
        .toLocaleLowerCase();
}
/**
 * 从若干助手回复中收集「足够长」的行标识。
 * @param texts 助手回复正文（可含多行）
 * @param minimum 参与比较的最短长度
 * @param limit 收集上限
 * @returns 归一化后的行标识集合
 */
export function echoIdentities(texts, minimum = ECHO_MIN_CHARS, limit = ECHO_LIMIT) {
    const echoes = new Set();
    for (const text of texts) {
        if (typeof text !== 'string' || text === '')
            continue;
        for (const line of text.split(/\r?\n/)) {
            if (line.length < minimum)
                continue;
            const identity = echoIdentity(line);
            if (identity.length < minimum)
                continue;
            echoes.add(identity);
            if (echoes.size >= limit)
                return echoes;
        }
    }
    return echoes;
}
/**
 * 候选是否为某条助手行的逐字回声。
 * @param candidate 候选文本
 * @param echoes 由 {@link echoIdentities} 得到的集合
 * @param minimum 参与比较的最短长度
 */
export function isAssistantEcho(candidate, echoes, minimum = ECHO_MIN_CHARS) {
    if (echoes.size === 0)
        return false;
    if (candidate.length < minimum)
        return false;
    return echoes.has(echoIdentity(candidate));
}
//# sourceMappingURL=prediction-echo.js.map