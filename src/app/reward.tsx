/**
 * Deep link target for the shop QR itself (`connectguru://reward?qr=…`), so scanning it with the
 * phone's own camera app opens the bill-amount screen directly.
 */
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function RewardLink() {
  const { qr } = useLocalSearchParams<{ qr?: string }>();
  if (!qr) return <Redirect href="/rewards/scan" />;
  return <Redirect href={{ pathname: '/rewards/earn', params: { code: qr } }} />;
}
