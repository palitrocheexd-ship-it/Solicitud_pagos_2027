import { Redirect } from 'expo-router';
import { Loading } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';

export default function Home() {
  const { profile, isFinance } = useAuth();
  if (!profile) return <Loading />;
  return <Redirect href={isFinance ? '/bandeja' : '/solicitudes'} />;
}
