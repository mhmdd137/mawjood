'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { SKILLS } from '@/lib/constants'

// ─── Schemas ────────────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'البريد الإلكتروني مطلوب')
    .email('صيغة البريد الإلكتروني غير صحيحة'),
  password: z
    .string()
    .min(1, 'كلمة المرور مطلوبة')
    .min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
})

const registerSchema = z.object({
  email: z
    .string()
    .min(1, 'البريد الإلكتروني مطلوب')
    .email('صيغة البريد الإلكتروني غير صحيحة'),
  password: z
    .string()
    .min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل')
    .regex(/[A-Z]/, 'يجب أن تحتوي على حرف كبير واحد على الأقل')
    .regex(/[0-9]/, 'يجب أن تحتوي على رقم واحد على الأقل'),
  role: z.enum(['volunteer', 'org'], {
    error: 'يرجى اختيار الدور',
  }),
  full_name: z.string().min(2, 'الاسم يجب أن يكون حرفين على الأقل').max(100),
  location: z.enum(['غزة الشمالية', 'غزة', 'دير البلح', 'خانيونس', 'رفح'], {
    error: 'يرجى اختيار الموقع',
  }),
  skills: z.array(z.string()).optional(),
  time_slot: z.enum(['morning', 'afternoon', 'flexible']).optional(),
})

// نفس حقول التسجيل بدون الإيميل وكلمة المرور — لمستخدمي Google
const completeProfileSchema = registerSchema
  .omit({ email: true, password: true })
  .extend({
    full_name: z
      .string({ error: 'الاسم مطلوب' })
      .trim()
      .min(2, 'الاسم يجب أن يكون حرفين على الأقل')
      .max(100, 'الاسم طويل جداً'),
    skills: z.array(z.enum(SKILLS, { error: 'مهارة غير صالحة' })),
  })

// ─── Types ───────────────────────────────────────────────────────────────────

export type LoginState = {
  error: string | null
  fieldErrors?: Partial<Record<'email' | 'password', string[]>>
}

export type RegisterState = {
  error: string | null
  fieldErrors?: Partial<
    Record<keyof z.infer<typeof registerSchema>, string[]>
  >
}

export type CompleteProfileState = {
  error: string | null
  fieldErrors?: Partial<Record<'full_name' | 'location' | 'role', string[]>>
}

// ─── Actions ─────────────────────────────────────────────────────────────────

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const raw = {
    email: formData.get('email'),
    password: formData.get('password'),
  }

  const parsed = loginSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: null,
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    // لا نكشف سبب تحديد — رسالة عامة للأمان
    return { error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function registerAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const skillsRaw = formData.get('skills')
  const skills = skillsRaw
    ? (JSON.parse(skillsRaw as string) as string[])
    : []

  const raw = {
    email: formData.get('email'),
    password: formData.get('password'),
    role: formData.get('role'),
    full_name: formData.get('full_name'),
    location: formData.get('location'),
    skills,
    time_slot: formData.get('time_slot') || undefined,
  }

  const parsed = registerSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: null,
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }

  const supabase = await createClient()

  const { data: authData, error: signUpError } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (signUpError) {
    if (signUpError.message.includes('already registered')) {
      return { error: 'هذا البريد الإلكتروني مسجل مسبقاً' }
    }
    return { error: 'حدث خطأ أثناء التسجيل. يرجى المحاولة مرة أخرى' }
  }

  if (!authData.user) {
    return { error: 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى' }
  }

  const { error: profileError } = await supabase.from('profiles').insert({
    id: authData.user.id,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    location: parsed.data.location,
    skills: parsed.data.role === 'volunteer' ? (parsed.data.skills ?? []) : [],
    time_slot: parsed.data.role === 'volunteer' ? (parsed.data.time_slot ?? null) : null,
    bio: '',
    avatar_url: null,
    signature_path: null,
    is_verified: false,
  })

  if (profileError) {
    // Auth user تم إنشاؤه لكن الـ profile فشل — نسجّل الخطأ
    console.error('Profile creation failed:', profileError.message)
    return { error: 'حدث خطأ أثناء حفظ البيانات. يرجى التواصل مع الدعم' }
  }

  revalidatePath('/', 'layout')

  if (parsed.data.role === 'org') {
    redirect('/dashboard?status=pending_verification')
  }

  redirect('/dashboard')
}

export async function completeProfileAction(
  _prev: CompleteProfileState,
  formData: FormData
): Promise<CompleteProfileState> {
  let skills: unknown = []
  try {
    skills = JSON.parse(String(formData.get('skills') ?? '[]'))
  } catch {
    return { error: 'بيانات المهارات غير صالحة' }
  }

  const parsed = completeProfileSchema.safeParse({
    role: formData.get('role'),
    full_name: formData.get('full_name'),
    location: formData.get('location'),
    skills,
    time_slot: formData.get('time_slot') || undefined,
  })

  if (!parsed.success) {
    const { full_name, location, role } = parsed.error.flatten().fieldErrors
    return {
      error: 'يوجد خطأ في البيانات المدخلة',
      fieldErrors: { full_name, location, role },
    }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const isVolunteer = parsed.data.role === 'volunteer'

  const { error } = await supabase.from('profiles').insert({
    id: user.id,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    location: parsed.data.location,
    skills: isVolunteer ? parsed.data.skills : [],
    time_slot: isVolunteer ? (parsed.data.time_slot ?? null) : null,
    bio: '',
    avatar_url: null,
    signature_path: null,
    is_verified: false,
  })

  // 23505: الـ profile موجود أصلاً (مثلاً ضغط مرتين) — نكمل للداشبورد
  if (error && error.code !== '23505') {
    console.error('Profile creation failed:', error.message)
    return { error: 'حدث خطأ أثناء حفظ البيانات. يرجى المحاولة مرة أخرى' }
  }

  revalidatePath('/', 'layout')
  redirect(isVolunteer ? '/dashboard' : '/dashboard?status=pending_verification')
}

export async function signInWithGoogleAction(): Promise<{ url: string } | { error: string }> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
    },
  })

  if (error || !data.url) {
    return { error: 'تعذّر تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى' }
  }

  return { url: data.url }
}

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}