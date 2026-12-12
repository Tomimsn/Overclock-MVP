'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { HudHeader } from '@/components/ui/Primitives';

/**
 * Legacy `/exams` route redirect bridge.
 * Exams are now managed exclusively inside their corresponding subject in `/subjects`.
 */
export default function ExamsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/subjects');
  }, [router]);

  return (
    <div className="max-w-[760px] mx-auto space-y-4">
      <HudHeader
        title="EXÁMENES EN"
        accent="MATERIAS"
        subtitle="LOS EXÁMENES SE GESTIONAN DIRECTAMENTE DENTRO DE CADA MATERIA"
      />
      <div className="oc-panel text-center py-8 space-y-3">
        <p className="font-mono-oc text-[12px] text-[var(--text2)]">
          Redirigiendo a <strong>Materias y Evaluaciones</strong> para gestionar los exámenes
          asociados a cada materia...
        </p>
        <Link href="/subjects" className="oc-btn oc-btn-primary">
          <BookOpen size={14} />
          IR A MATERIAS
        </Link>
      </div>
    </div>
  );
}
