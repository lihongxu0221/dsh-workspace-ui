/**
 * 预测提示词的内容筛选与排序（纯函数，供 buildPrompt 与单测共用）。
 */
/** 只有真实用户消息进入对话尾部；运行时上下文等内部消息一律排除（source 缺失按真实用户处理）。 */
export function isPredictableUserMessage(source) {
    if (source === null || typeof source !== 'object')
        return true;
    const kind = source.kind;
    if (typeof kind !== 'string' || kind === '')
        return true;
    return kind === 'user' || kind === 'user-question-reply';
}
/**
 * 问答卡片回复以 JSON 存续：questions 在前、answers 在后，保头截断会把 answers 切掉。
 * 仅当两个字段都是数组时把 answers 提到 questions 之前，其余字段保持原有顺序。
 */
export function prioritizeQuestionAnswers(text) {
    let data;
    try {
        data = JSON.parse(text);
    }
    catch {
        return text;
    }
    if (data === null || typeof data !== 'object' || Array.isArray(data))
        return text;
    const record = data;
    if (!Array.isArray(record.questions) || !Array.isArray(record.answers))
        return text;
    const { questions, answers, ...rest } = record;
    return JSON.stringify({ ...rest, answers, questions });
}
//# sourceMappingURL=prediction-context.js.map