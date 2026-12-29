// src/features/auth/components/AuthLayout.tsx
import React from 'react'
import Image from 'next/image'

interface AuthLayoutProps {
  children: React.ReactNode
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-row" lang="ar">
      {/* Left side — brand panel */}
      <aside
        className="hidden lg:flex lg:w-[45%] flex-col justify-center px-12 py-10"
        style={{ backgroundColor: '#3C3489' }}
        aria-label="معلومات المنصة"
      >
        {/* New Mapped Logo + Brand Name (Balanced Premium Stacked) */}
        <div className="flex flex-col items-center text-center">
          {/* حاوية اللوجو مع استخدام خدعة الفلتر لقلب اللون الأزرق الشفاف إلى أبيض ناصع */}
          <div 
            style={{ filter: 'brightness(0) invert(1)' }} 
            className="mb-3 transition-transform duration-300 hover:scale-105"
          >
            <Image
              src="/logo-icon.png" // تأكد من وجود الصورة الشفافة بهذا المسار داخل مجلد public
              alt="شعار موجود"
              width={64}
              height={64}
              priority
              className="object-contain"
            />
          </div>
          
          <div>
            <p className="text-2xl font-bold text-white tracking-wide">موجود</p>
            <p className="text-xs mt-1" style={{ color: '#AFA9EC' }}>
              منصة التطوع في غزة
            </p>
          </div>
        </div>
      </aside>

      {/* Right side — form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-white" dir="rtl">
        <div className="w-full max-w-[420px]">{children}</div>
      </div>
    </div>
  )
}