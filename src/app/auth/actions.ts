'use server';

import { redirect } from 'next/navigation';

import { isSupabaseConfigured } from '@/config/publicEnv';
import { createClient } from '@/lib/supabase/server';

function cleanNextPath(raw: FormDataEntryValue | null): string {
  const value = String(raw ?? '/interview');
  if (!value.startsWith('/') || value.startsWith('//')) {
    return '/interview';
  }
  return value;
}

export type AuthFormState = {
  error: string;
};

export async function signUp(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase 설정이 없습니다. .env를 확인하세요.' };
  }

  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const displayName = String(formData.get('displayName') ?? '').trim();
  const next = cleanNextPath(formData.get('next'));

  if (!email || !password) {
    return { error: '이메일과 비밀번호를 입력해 주세요.' };
  }
  if (password.length < 8) {
    return { error: '비밀번호는 8자 이상으로 해 주세요.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName || email.split('@')[0],
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  redirect(next);
}

export async function signIn(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase 설정이 없습니다. .env를 확인하세요.' };
  }

  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const next = cleanNextPath(formData.get('next'));

  if (!email || !password) {
    return { error: '이메일과 비밀번호를 입력해 주세요.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: '로그인에 실패했습니다. 이메일·비밀번호를 확인해 주세요.' };
  }

  redirect(next);
}

export async function signOut() {
  if (!isSupabaseConfigured()) {
    redirect('/');
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

export async function updateDisplayName(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase 설정이 없습니다.' };
  }

  const displayName = String(formData.get('displayName') ?? '').trim();
  if (!displayName) {
    return { error: '표시 이름을 입력해 주세요.' };
  }
  if (displayName.length > 40) {
    return { error: '표시 이름은 40자 이하로 해 주세요.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: '로그인이 필요합니다.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', user.id);

  if (error) {
    return { error: '프로필을 저장하지 못했습니다.' };
  }

  redirect('/account');
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export async function updateCandidateBrief(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase 설정이 없습니다.' };
  }

  const targetOrg = clip(String(formData.get('targetOrg') ?? ''), 80);
  const targetRole = clip(String(formData.get('targetRole') ?? ''), 80);
  const experienceSummary = clip(String(formData.get('experienceSummary') ?? ''), 800);
  const motivation = clip(String(formData.get('motivation') ?? ''), 800);

  if (!targetOrg || !targetRole) {
    return { error: '지원 기관과 직무는 필수입니다.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: '로그인이 필요합니다.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      target_org: targetOrg,
      target_role: targetRole,
      experience_summary: experienceSummary || null,
      motivation: motivation || null,
    })
    .eq('id', user.id);

  if (error) {
    return { error: '지원 요약을 저장하지 못했습니다.' };
  }

  redirect('/account');
}
