/**
 * 预测候选的「整行裁剪」。
 *
 * 流在 max-tokens 处结束时，最后一行是半句，要丢掉；但如果整段文本没有换行，
 * 就说明只有一行候选——此时必须保留原文，否则会被裁成空串（参考插件 2.4.17
 * 修同类问题）。
 */
/** 只保留最后一个完整行；没有任何换行时原样返回（去尾部空白）。 */
export function trimToWholeLines(text) {
    const cut = text.lastIndexOf('\n');
    if (cut < 0)
        return text.trimEnd();
    return text.slice(0, cut + 1);
}
//# sourceMappingURL=prediction-lines.js.map