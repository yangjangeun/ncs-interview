/**
 * 서버 전용 환경변수.
 * 클라이언트 컴포넌트에서 import 하지 마세요.
 */
function pick(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }
  return '';
}

export const serverEnv = {
  openAiApiKey: pick(process.env.OPENAI_API_KEY),
  openAiModel: pick(process.env.OPENAI_MODEL) || 'gpt-4o-mini',
  deepSeekApiKey: pick(process.env.DEEPSEEK_API_KEY),
  deepSeekModel: pick(process.env.DEEPSEEK_MODEL) || 'deepseek-chat',
  geminiApiKey: pick(process.env.GEMINI_API_KEY),
  geminiModel: pick(process.env.GEMINI_MODEL) || 'gemini-2.0-flash',
};

export function hasAnyLlmKey(): boolean {
  return Boolean(
    serverEnv.openAiApiKey || serverEnv.deepSeekApiKey || serverEnv.geminiApiKey,
  );
}

/** 키 값 없이 어떤 제공자가 준비됐는지 표시 */
export function llmProviderStatus() {
  return {
    openai: Boolean(serverEnv.openAiApiKey),
    deepseek: Boolean(serverEnv.deepSeekApiKey),
    gemini: Boolean(serverEnv.geminiApiKey),
  };
}
