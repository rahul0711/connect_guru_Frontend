/**
 * Shared add / edit form for marketplace rewards (multipart fields from ADMIN-API §9.6).
 */
import type { Field, FormValues } from '@/components/admin/kit';
import { statusLabel } from '@/components/admin/kit';
import { resolveImageUrl } from '@/lib/image-url';
import type { RewardCategory, RewardItem } from '@/services/adminPortal';

export type RewardMeta = {
  categories: RewardCategory[];
  businesses: { businessId: number; name: string }[];
  fulfilmentTypes: string[];
};

const FULFIL_LABEL: Record<string, string> = {
  VoucherCode: 'Voucher code',
  Physical: 'Shipped item',
  Digital: 'Digital (team sends)',
  PartnerRedeem: 'At a partner shop',
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function rewardFields(meta: RewardMeta, editing: boolean): Field[] {
  return [
    { key: 'image', label: 'Picture', type: 'image', hint: 'JPG, PNG or WEBP, up to 5 MB.' },
    ...(editing ? [{ key: 'removeImage', label: 'Remove the current picture', type: 'switch' } as Field] : []),
    { key: 'title', label: 'Title', type: 'text', required: true, placeholder: 'e.g. ₹100 Amazon voucher' },
    { key: 'description', label: 'Description', type: 'multiline' },
    {
      key: 'categoryId',
      label: 'Category',
      type: 'select',
      required: true,
      options: meta.categories.map(c => ({ label: c.name, value: String(c.rewardCategoryId) })),
    },
    {
      key: 'fulfilmentType',
      label: 'How the customer gets it',
      type: 'select',
      required: true,
      options: (meta.fulfilmentTypes.length ? meta.fulfilmentTypes : Object.keys(FULFIL_LABEL)).map(t => ({
        label: FULFIL_LABEL[t] ?? statusLabel(t),
        value: t,
      })),
    },
    {
      key: 'partnerBusinessId',
      label: 'Partner shop',
      type: 'select',
      hint: 'Only for “At a partner shop”.',
      options: meta.businesses.map(b => ({ label: b.name, value: String(b.businessId) })),
    },
    { key: 'pointsCost', label: 'Points cost', type: 'number', required: true },
    { key: 'mrpAmount', label: 'Worth (₹)', type: 'decimal' },
    { key: 'stockQuantity', label: 'Stock', type: 'number', hint: 'Leave empty for unlimited.' },
    { key: 'perUserLimit', label: 'Limit per customer', type: 'number' },
    { key: 'validFrom', label: 'Available from', type: 'date' },
    { key: 'validTo', label: 'Available until', type: 'date' },
    { key: 'terms', label: 'Terms', type: 'multiline' },
    { key: 'displayOrder', label: 'Display order', type: 'number' },
    { key: 'isActive', label: 'Live in the app', type: 'switch' },
  ];
}

export const rewardInitial = (r?: RewardItem): FormValues =>
  r
    ? {
        image: resolveImageUrl(r.imageUrl) ?? null,
        title: r.title,
        description: r.description ?? '',
        categoryId: String(r.rewardCategoryId),
        fulfilmentType: r.fulfilmentType,
        partnerBusinessId: r.partnerBusinessId != null ? String(r.partnerBusinessId) : '',
        pointsCost: String(r.pointsCost),
        mrpAmount: r.mrpAmount != null ? String(r.mrpAmount) : '',
        stockQuantity: r.stockQuantity != null ? String(r.stockQuantity) : '',
        perUserLimit: r.perUserLimit != null ? String(r.perUserLimit) : '',
        validFrom: r.validFrom?.slice(0, 10) ?? '',
        validTo: r.validTo?.slice(0, 10) ?? '',
        terms: r.terms ?? '',
        displayOrder: r.displayOrder != null ? String(r.displayOrder) : '',
        isActive: r.isActive,
      }
    : { isActive: false, fulfilmentType: 'VoucherCode' };

/** Validates and builds the multipart body. Throws an Error with a readable message. */
export function rewardFormData(v: FormValues): FormData {
  const pts = Number(v.pointsCost);
  if (!Number.isInteger(pts) || pts <= 0) throw new Error('Points cost must be a whole number above 0.');
  if (v.fulfilmentType === 'PartnerRedeem' && !v.partnerBusinessId) throw new Error('Pick the partner shop.');
  for (const k of ['validFrom', 'validTo']) if (v[k] && !DATE.test(v[k])) throw new Error('Dates must be YYYY-MM-DD.');

  const f = new FormData();
  const put = (k: string, val: unknown) => f.append(k, val == null ? '' : String(val).trim());
  put('RewardCategoryId', v.categoryId);
  put('Title', v.title);
  put('Description', v.description);
  put('PointsCost', pts);
  put('MrpAmount', v.mrpAmount);
  put('FulfilmentType', v.fulfilmentType);
  put('PartnerBusinessId', v.fulfilmentType === 'PartnerRedeem' ? v.partnerBusinessId : '');
  put('StockQuantity', v.stockQuantity);
  put('PerUserLimit', v.perUserLimit);
  put('ValidFrom', v.validFrom);
  put('ValidTo', v.validTo);
  put('Terms', v.terms);
  put('DisplayOrder', v.displayOrder);
  put('IsActive', v.isActive ? 'true' : 'false');
  if (v.image && typeof v.image === 'object' && v.image.uri) {
    const type = v.image.mimeType ?? 'image/jpeg';
    f.append('Image', { uri: v.image.uri, name: `reward.${type.split('/')[1] ?? 'jpg'}`, type } as any);
  } else if (v.removeImage) {
    put('RemoveImage', 'true');
  }
  return f;
}

export const fulfilLabel = (t: string) => FULFIL_LABEL[t] ?? statusLabel(t);
