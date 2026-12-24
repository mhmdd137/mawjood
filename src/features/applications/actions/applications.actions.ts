'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin-client'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { applicationActionSchema, createApplicationSchema } from '@/lib/validations'
import { hasDeadlinePassed } from '@/lib/utils'

export async function updateApplicationStatus(
  applicationId: string,
  status: 'accepted' | 'rejected'
): Promise<{ error: string | null }> {
  const parsed = applicationActionSchema.safeParse({
    application_id: applicationId,
    action: status,
  })
  if (!parsed.success) return { error: 'بيانات غير صالحة' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Verify org owns the opportunity
  const { data: application } = await supabase
    .from('applications')
    .select('id, volunteer_id, opportunity_id, opportunities!inner(org_id)')
    .eq('id', applicationId)
    .single()

  if (!application) return { error: 'التقديم غير موجود' }

  const opp = application.opportunities as unknown as { org_id: string }
  if (opp.org_id !== user.id) return { error: 'غير مصرح' }

  const { error } = await supabase
    .from('applications')
    .update({ status })
    .eq('id', applicationId)

  if (error) return { error: error.message }

  // Send notification to volunteer
  const adminClient = createAdminClient()
  const notificationType = status === 'accepted' ? 'application_accepted' : 'application_rejected'
  const notificationMessage =
    status === 'accepted'
      ? 'تم قبول تقديمك على إحدى الفرص. بانتظار انضمامك للفريق الميداني.'
      : 'للأسف تم رفض تقديمك. يمكنك التقديم على فرص أخرى.'

  await adminClient.from('notifications').insert({
    user_id: application.volunteer_id,
    type: notificationType,
    message: notificationMessage,
    is_read: false,
    related_id: application.opportunity_id,
  })

  revalidatePath('/dashboard/applications')
  revalidatePath(`/dashboard/opportunities/${application.opportunity_id}`)
  return { error: null }
}

export async function createApplication(
  opportunityId: string,
  message: string
): Promise<{ error: string | null }> {
  const parsed = createApplicationSchema.safeParse({
    opportunity_id: opportunityId,
    message,
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'يجب تسجيل الدخول أولاً' }

  // تحقق إنه متطوع
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'volunteer') return { error: 'متاح للمتطوعين فقط' }

  // تحقق إن الفرصة موجودة ومفتوحة
  const { data: opportunity } = await supabase
    .from('opportunities')
    .select('title, org_id, status, end_date')
    .eq('id', opportunityId)
    .single()

  if (!opportunity || opportunity.status !== 'open') {
    return { error: 'هذه الفرصة غير متاحة للتقديم' }
  }

  if (hasDeadlinePassed(opportunity.end_date)) {
    return { error: 'انتهى موعد التقديم على هذه الفرصة' }
  }

  // تحقق ما قدّم مسبقاً
  const { data: existing } = await supabase
    .from('applications')
    .select('id')
    .eq('volunteer_id', user.id)
    .eq('opportunity_id', opportunityId)
    .single()

  if (existing) return { error: 'قدّمت على هذه الفرصة مسبقاً' }

  const { error } = await supabase
    .from('applications')
    .insert({
      volunteer_id: user.id,
      opportunity_id: opportunityId,
      message: parsed.data.message,
      status: 'pending',
    })

  if (error) return { error: error.message }

  // إشعار المنظمة — لو فشل، التقديم نفسه محفوظ
  const { error: notificationError } = await createAdminClient()
    .from('notifications')
    .insert({
      user_id: opportunity.org_id,
      type: 'new_application',
      message: `متطوع جديد قدّم على فرصة "${opportunity.title}"`,
      is_read: false,
      related_id: opportunityId,
    })

  if (notificationError) {
    console.error('Failed to notify organization:', notificationError.message)
  }

  revalidatePath(`/opportunities/${opportunityId}`)
  revalidatePath('/dashboard/applications')
  return { error: null }
}
