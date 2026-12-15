/**
 * 预测请求的输出 token 预算。
 *
 * 推理模型先消耗 reasoning tokens，固定 220 会把正文饿死；推理路由提升到至少 1024，
 * 非推理路由保持用户配置。
 */
export declare const REASONING_MIN_OUTPUT_TOKENS = 1024;
export declare function predictionTokenBudget(configured: number, reasoning: boolean): number;
//# sourceMappingURL=prediction-budget.d.ts.map