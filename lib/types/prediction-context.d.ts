/**
 * 预测提示词的内容筛选与排序（纯函数，供 buildPrompt 与单测共用）。
 */
/** 只有真实用户消息进入对话尾部；运行时上下文等内部消息一律排除（source 缺失按真实用户处理）。 */
export declare function isPredictableUserMessage(source: unknown): boolean;
/**
 * 问答卡片回复以 JSON 存续：questions 在前、answers 在后，保头截断会把 answers 切掉。
 * 仅当两个字段都是数组时把 answers 提到 questions 之前，其余字段保持原有顺序。
 */
export declare function prioritizeQuestionAnswers(text: string): string;
//# sourceMappingURL=prediction-context.d.ts.map