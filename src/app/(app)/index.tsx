import { Redirect } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';

export default function Home() {
  const { isFinance } = useAuth();
  return <Redirect href={isFinance ? '/bandeja' : '/solicitudes'} />;
}
