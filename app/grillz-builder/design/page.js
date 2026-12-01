import { redirect } from 'next/navigation';

// Metal and design are now tabs in the design studio; keep old links working.
export default function DesignPage() {
  redirect('/grillz-builder?tab=design');
}
