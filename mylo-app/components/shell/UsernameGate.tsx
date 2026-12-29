'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/lib/account/session';

/* An account that never picked its own username (sign-up made one from the
   email) is sent to pick one before anything else. */
const FREE = /^\/(onboarding|signin|setup|welcome|reset|age|offline|u\/)/;
export default function UsernameGate() {
  const { profile, session } = useSession();
  const path = usePathname();
  const router = useRouter();
  const need = !!session && !!profile && profile.username_set === false && !FREE.test(path);
  useEffect(() => { if (need) router.replace(`/setup/username?next=${encodeURIComponent(path)}`); }, [need, path, router]);
  return null;
}
