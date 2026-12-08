import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const ORANGE = '#FF5B00';
const TEXT = '#000000';
const SECONDARY = '#5E6466';
const BORDER = '#E4E6E7';

export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export type BusinessExtraValues = {
  website: string;
  whatsAppNumber: string;
  /** e.g. ['Mon','Tue'] */
  workingDays: string[];
  /** "HH:mm" */
  openingTime: string;
  /** "HH:mm" */
  closingTime: string;
};

export const EMPTY_BUSINESS_EXTRAS: BusinessExtraValues = {
  website: '',
  whatsAppNumber: '',
  workingDays: [],
  openingTime: '',
  closingTime: '',
};

/** Build form state from API values ("Mon,Tue", "09:00", …). */
export function extrasFromApi(b: {
  website?: string | null;
  whatsAppNumber?: string | null;
  workingDays?: string | null;
  openingTime?: string | null;
  closingTime?: string | null;
}): BusinessExtraValues {
  return {
    website: b.website ?? '',
    whatsAppNumber: b.whatsAppNumber ?? '',
    workingDays: (b.workingDays ?? '')
      .split(',')
      .map(d => d.trim())
      .filter(d => (WEEK_DAYS as readonly string[]).includes(d)),
    openingTime: b.openingTime ?? '',
    closingTime: b.closingTime ?? '',
  };
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Returns an error message, or null when valid. Opening and closing time must be sent together. */
export function validateBusinessExtras(v: BusinessExtraValues): string | null {
  const open = v.openingTime.trim();
  const close = v.closingTime.trim();
  if ((open && !close) || (!open && close)) return 'Please enter both opening and closing time, or leave both empty.';
  if (open && !HHMM.test(open)) return 'Opening time must be in 24-hour HH:mm format, e.g. 09:00.';
  if (close && !HHMM.test(close)) return 'Closing time must be in 24-hour HH:mm format, e.g. 19:00.';
  const wa = v.whatsAppNumber.replace(/[^0-9]/g, '');
  if (v.whatsAppNumber.trim() && (wa.length < 10 || wa.length > 13)) return 'Please enter a valid WhatsApp number.';
  return null;
}

/**
 * Appends the extra fields to a multipart form.
 * `mode: 'create'` omits empty fields; `mode: 'update'` sends empty strings so the
 * backend clears a value the user removed (omit = keep, "" = clear).
 */
export function appendBusinessExtras(
  formData: FormData,
  v: BusinessExtraValues,
  mode: 'create' | 'update',
  initial?: BusinessExtraValues,
) {
  const days = WEEK_DAYS.filter(d => v.workingDays.includes(d)).join(',');
  const fields: [string, string, string | undefined][] = [
    ['Website', v.website.trim(), initial?.website.trim()],
    ['WhatsAppNumber', v.whatsAppNumber.trim(), initial?.whatsAppNumber.trim()],
    ['WorkingDays', days, initial ? WEEK_DAYS.filter(d => initial.workingDays.includes(d)).join(',') : undefined],
  ];
  for (const [key, value, before] of fields) {
    if (mode === 'create') {
      if (value) formData.append(key, value);
    } else if (value !== before) {
      formData.append(key, value); // "" clears it
    }
  }
  // Times travel together
  const open = v.openingTime.trim();
  const close = v.closingTime.trim();
  const timesChanged = !initial || open !== initial.openingTime.trim() || close !== initial.closingTime.trim();
  if (mode === 'create') {
    if (open && close) {
      formData.append('OpeningTime', open);
      formData.append('ClosingTime', close);
    }
  } else if (timesChanged) {
    formData.append('OpeningTime', open);
    formData.append('ClosingTime', close);
  }
}

/** Formats typed digits as HH:mm ("930" → "09:30" on blur is up to the user; here we only insert the colon). */
function maskTime(text: string): string {
  const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function BusinessExtraFields({
  value,
  onChange,
}: {
  value: BusinessExtraValues;
  onChange: (next: BusinessExtraValues) => void;
}) {
  const set = <K extends keyof BusinessExtraValues>(key: K, v: BusinessExtraValues[K]) =>
    onChange({ ...value, [key]: v });

  const toggleDay = (d: string) =>
    set(
      'workingDays',
      value.workingDays.includes(d) ? value.workingDays.filter(x => x !== d) : [...value.workingDays, d],
    );

  return (
    <View>
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Website</Text>
        <TextInput
          style={styles.input}
          placeholder="www.yourbusiness.com"
          placeholderTextColor="#5E6466"
          value={value.website}
          onChangeText={t => set('website', t)}
          autoCapitalize="none"
          keyboardType="url"
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>WhatsApp Number</Text>
        <TextInput
          style={styles.input}
          placeholder="Leave empty to use your phone number"
          placeholderTextColor="#5E6466"
          value={value.whatsAppNumber}
          onChangeText={t => set('whatsAppNumber', t)}
          keyboardType="phone-pad"
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Working Days</Text>
        <View style={styles.daysRow}>
          {WEEK_DAYS.map(d => {
            const on = value.workingDays.includes(d);
            return (
              <Pressable key={d} style={[styles.dayChip, on && styles.dayChipOn]} onPress={() => toggleDay(d)}>
                <Text style={[styles.dayChipText, on && styles.dayChipTextOn]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.rowFields}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={styles.label}>Opening Time</Text>
          <TextInput
            style={styles.input}
            placeholder="09:00"
            placeholderTextColor="#5E6466"
            value={value.openingTime}
            onChangeText={t => set('openingTime', maskTime(t))}
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={styles.label}>Closing Time</Text>
          <TextInput
            style={styles.input}
            placeholder="19:00"
            placeholderTextColor="#5E6466"
            value={value.closingTime}
            onChangeText={t => set('closingTime', maskTime(t))}
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
      </View>
      <Text style={styles.hint}>24-hour format, e.g. 09:00 and 19:00. Leave both empty if you don't want to show hours.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldGroup: { marginBottom: 16 },
  rowFields: { flexDirection: 'row', gap: 12 },
  label: { fontSize: 13, fontWeight: '600', color: TEXT, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: TEXT,
    backgroundColor: '#F5F6F6',
  },
  daysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F5F6F6',
  },
  dayChipOn: { backgroundColor: ORANGE, borderColor: ORANGE },
  dayChipText: { fontSize: 12, fontWeight: '700', color: SECONDARY },
  dayChipTextOn: { color: '#000000' },
  hint: { fontSize: 11, color: SECONDARY, marginTop: -8, marginBottom: 16 },
});
