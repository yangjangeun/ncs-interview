import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const envPath = resolve(root, '.env');
const legacyEnvPath = resolve(root, '..', 'talk_old', '.env');

function readEnv() {
  const values = {};
  if (!existsSync(envPath)) return values;
  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator < 1) continue;
    values[line.slice(0, separator)] = line.slice(separator + 1);
  }
  return values;
}

function updateEnv(updates) {
  const original = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
  const lines = original.split(/\r?\n/);
  const remaining = new Map(Object.entries(updates));
  const next = lines.map((line) => {
    const separator = line.indexOf('=');
    if (separator < 1) return line;
    const key = line.slice(0, separator);
    if (!remaining.has(key)) return line;
    const value = remaining.get(key);
    remaining.delete(key);
    return `${key}=${value}`;
  });
  if (remaining.size) {
    next.push('', '# Supabase 자동 설정');
    for (const [key, value] of remaining) next.push(`${key}=${value}`);
  }
  writeFileSync(envPath, `${next.join('\n').replace(/\n+$/, '')}\n`, 'utf8');
}

function importExistingLlmKeys() {
  const current = readEnv();
  if (
    current.OPENAI_API_KEY ||
    current.DEEPSEEK_API_KEY ||
    current.GEMINI_API_KEY ||
    !existsSync(legacyEnvPath)
  ) {
    return;
  }

  const legacy = {};
  for (const rawLine of readFileSync(legacyEnvPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator > 0) legacy[line.slice(0, separator)] = line.slice(separator + 1);
  }

  const updates = {};
  for (const key of ['OPENAI_API_KEY', 'DEEPSEEK_API_KEY', 'GEMINI_API_KEY']) {
    if (legacy[key]) updates[key] = legacy[key];
  }
  if (Object.keys(updates).length) {
    updateEnv(updates);
    console.log('기존 앱의 LLM 키를 새 앱 .env에 안전하게 반영했습니다.');
  }
}

function command(args, options = {}) {
  const executable =
    process.platform === 'win32'
      ? resolve(root, 'node_modules', '.bin', 'supabase.cmd')
      : resolve(root, 'node_modules', '.bin', 'supabase');
  return execFileSync(executable, args, {
    cwd: root,
    env: { ...process.env, ...options.env, SUPABASE_YES: 'true' },
    encoding: 'utf8',
    stdio: options.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
}

function hasDocker() {
  try {
    execFileSync('docker', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function findProjectRef(value) {
  if (!value || typeof value !== 'object') return '';
  if (typeof value.ref === 'string') return value.ref;
  if (typeof value.id === 'string' && /^[a-z]{20}$/.test(value.id)) return value.id;
  for (const child of Object.values(value)) {
    const found = findProjectRef(child);
    if (found) return found;
  }
  return '';
}

function findPublicKey(value) {
  const entries = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.values(value).flatMap((item) => (Array.isArray(item) ? item : [item]))
      : [];
  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name ?? item.type ?? '').toLowerCase();
    const key = item.api_key ?? item.key ?? item.value;
    if (
      typeof key === 'string' &&
      (name.includes('anon') || name.includes('publishable'))
    ) {
      return key;
    }
  }
  return '';
}

function setupLocal() {
  console.log('Docker 기반 로컬 Supabase를 시작합니다.');
  command(['start', '--yes']);
  command(['db', 'reset', '--yes']);
  const output = command(
    [
      'status',
      '-o',
      'env',
      '--override-name',
      'api.url=NEXT_PUBLIC_SUPABASE_URL',
      '--override-name',
      'auth.anon_key=NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ],
    { capture: true },
  );
  const updates = {};
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(
      /^(NEXT_PUBLIC_SUPABASE_URL|NEXT_PUBLIC_SUPABASE_ANON_KEY)=(.*)$/,
    );
    if (match) updates[match[1]] = match[2].replace(/^"|"$/g, '');
  }
  updateEnv(updates);
  console.log('로컬 DB 마이그레이션과 .env 반영이 완료되었습니다.');
}

function setupRemote(initialEnv) {
  const cliEnv = { SUPABASE_ACCESS_TOKEN: initialEnv.SUPABASE_ACCESS_TOKEN };
  let projectRef = initialEnv.SUPABASE_PROJECT_REF;
  const dbPassword = initialEnv.SUPABASE_DB_PASSWORD;

  if (!projectRef) {
    if (!initialEnv.SUPABASE_ORG_ID || !dbPassword) {
      throw new Error(
        '원격 프로젝트 자동 생성에는 SUPABASE_ORG_ID와 SUPABASE_DB_PASSWORD가 필요합니다.',
      );
    }
    const output = command(
      [
        'projects',
        'create',
        'ncs-interview',
        '--org-id',
        initialEnv.SUPABASE_ORG_ID,
        '--db-password',
        dbPassword,
        '--region',
        initialEnv.SUPABASE_REGION || 'ap-northeast-2',
        '--output-format',
        'json',
        '--yes',
      ],
      { capture: true, env: cliEnv },
    );
    projectRef = findProjectRef(JSON.parse(output));
    if (!projectRef) throw new Error('생성된 Supabase project ref를 읽지 못했습니다.');
    updateEnv({ SUPABASE_PROJECT_REF: projectRef });
  }

  command(['link', '--project-ref', projectRef, '--yes'], { env: cliEnv });
  const pushArgs = ['db', 'push', '--remote', '--include-all', '--yes'];
  if (dbPassword) pushArgs.push('--password', dbPassword);
  command(pushArgs, { env: cliEnv });

  const keysOutput = command(
    [
      'projects',
      'api-keys',
      `--remote=${projectRef}`,
      '--output-format',
      'json',
    ],
    { capture: true, env: cliEnv },
  );
  const publicKey = findPublicKey(JSON.parse(keysOutput));
  if (!publicKey) throw new Error('Supabase 공개 API 키를 읽지 못했습니다.');

  updateEnv({
    NEXT_PUBLIC_SUPABASE_URL: `https://${projectRef}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: publicKey,
    SUPABASE_PROJECT_REF: projectRef,
  });
  console.log('원격 DB 마이그레이션과 .env 반영이 완료되었습니다.');
}

importExistingLlmKeys();
const env = readEnv();
try {
  if (env.SUPABASE_ACCESS_TOKEN) {
    setupRemote(env);
  } else if (hasDocker()) {
    setupLocal();
  } else {
    throw new Error(
      'Supabase 계정 토큰이 없고 Docker도 설치되어 있지 않습니다. ' +
        '.env에 SUPABASE_ACCESS_TOKEN과 원격 프로젝트 설정을 넣거나 Docker Desktop을 설치한 뒤 다시 실행하세요.',
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

