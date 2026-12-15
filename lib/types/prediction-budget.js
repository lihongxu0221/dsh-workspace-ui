/**
 * 预测请求的输出 token 预算。
 *
 * 推理模型先消耗 reasoning tokens，固定 220 会把正文饿死；推理路由提升到至少 1024，
 * 非推理路由保持用户配置。
 */
export const REASONING_MIN_OUTPUT_TOKENS = 1_024;
export function predictionTokenBudget(configured, reasoning) {
    return reasoning ? Math.max(configured, REASONING_MIN_OUTPUT_TOKENS) : configured;
}
//# sourceMappingURL=prediction-budget.js.map