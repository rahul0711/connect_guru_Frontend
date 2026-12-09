import { Redirect, Stack } from 'expo-router';

import { HOME } from '@/lib/app-variant';
import { FEATURES } from '@/lib/features';

/** Plans, payment and My Subscription. Hidden while FEATURES.subscriptions is off. */
export default function PlansLayout() {
  if (!FEATURES.subscriptions) return <Redirect href={HOME} />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
