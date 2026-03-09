// components/CTAButton.tsx
import Link from 'next/link';
import { GradientButton } from './v2/ui/gradient-button';

export default function CTAButton() {
  return (
    <Link href="/signup">
      <GradientButton>Get Started</GradientButton>
    </Link>
  );
}
