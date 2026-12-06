import type { Metadata } from 'next';
import SignupForm from '../_components/SignupForm';

export const metadata: Metadata = {
  title: 'Create account | STAR Lab',
  description: 'Create a researcher account for the STAR Lab study platform with an invite code.',
};

/** /researcher/signup?code=K7Q2-M9XD fills in the invite code from a shared link. */
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return <SignupForm initialCode={code ?? ''} />;
}
