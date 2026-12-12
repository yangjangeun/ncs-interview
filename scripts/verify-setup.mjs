import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { createClient } from '@supabase/supabase-js';

const root = resolve(import.meta.dirname, '..');
const envPath = resolve(root, '.env');
const env = {};

if (existsSync(envPath)) {
  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator > 0) env[line.slice(0, separator)] = line.slice(separator + 1);
  }
}

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Supabase URL 또는 공개키가 없습니다. npm run setup:supabase를 실행하세요.');
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const tables = [
  'profiles',
  'llm_usage_logs',
  'practice_sessions',
  'practice_turns',
  'source_documents',
  'debate_turns',
  'discussion_sessions',
  'discussion_turns',
  'interview_sessions',
  'interview_answers',
];

let failed = false;
for (const table of tables) {
  const { error } = await supabase.from(table).select('*', {
    count: 'exact',
    head: true,
  });
  if (error) {
    failed = true;
    console.error(`✗ ${table}: ${error.message}`);
  } else {
    console.log(`✓ ${table}`);
  }
}

const hasLlm = Boolean(
  env.OPENAI_API_KEY || env.DEEPSEEK_API_KEY || env.GEMINI_API_KEY,
);
if (!hasLlm) {
  failed = true;
  console.error('✗ LLM API 키가 없습니다.');
} else {
  console.log('✓ LLM API 키');
}

if (failed) process.exit(1);
console.log('필수 설정과 DB 구성이 정상입니다.');

