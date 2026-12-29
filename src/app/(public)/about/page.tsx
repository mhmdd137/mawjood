import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'عن موجود — موجود',
}

interface AboutSection {
  title: string
  body: string
}

const SECTIONS: AboutSection[] = [
  {
    title: 'ما هو موجود؟',
    body: 'منصة تجمع المتطوعين والمنظمات في غزة في مكان واحد. المنظمة تنشر ما تحتاجه، والمتطوع يجد الفرصة المناسبة له ويتقدّم إليها.',
  },
  {
    title: 'كيف تُرتَّب الفرص؟',
    body: 'حسب مهارات المتطوع وموقعه والوقت الذي يناسبه. الأقرب إليه يظهر أولاً، وبقية الفرص تبقى ظاهرة أمامه.',
  },
  {
    title: 'ماذا بعد التطوع؟',
    body: 'تُصدر المنظمة شهادة رقمية بعدد الساعات، عليها رمز QR يتيح لأي جهة التأكد من صحتها دون تسجيل دخول.',
  },
  {
    title: 'عن المشروع',
    body: 'مشروع تخرج في هندسة البرمجيات بجامعة الأزهر – غزة. الحسابات والفرص المعروضة حالياً تجريبية.',
  },
]

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-indigo-100 bg-indigo-50/50 px-6 py-16 text-center sm:px-12 lg:px-16">
        <h1 className="mb-4 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          موجود
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-600">
          منصة موجود للتطوع
        </p>
      </section>

      <dl className="mt-12 divide-y divide-gray-200">
        {SECTIONS.map((section) => (
          <div key={section.title} className="grid gap-2 py-8 sm:grid-cols-3 sm:gap-8">
            <dt className="text-lg font-bold text-gray-900">{section.title}</dt>
            <dd className="leading-relaxed text-gray-600 sm:col-span-2">{section.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
