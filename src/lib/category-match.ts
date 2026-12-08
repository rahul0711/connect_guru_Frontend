/**
 * Which businesses belong to which categories. Businesses list their categories by id or by name
 * (older records only have a single `category` name), so both are checked.
 */
import type { LucideIcon } from 'lucide-react-native';
import {
  Briefcase,
  Cake,
  Car,
  Coffee,
  FileText,
  GraduationCap,
  Heart,
  House,
  Megaphone,
  Plane,
  Shield,
  ShoppingBag,
  Stethoscope,
  Store,
  Tag,
  Ticket,
  Users,
  UtensilsCrossed,
  Wrench,
  Zap,
} from 'lucide-react-native';

import { type Category, resolveCategoryId } from '@/services/admin';

type BizLike = {
  categories?: { categoryId?: number; id?: number; categoryName?: string }[] | null;
  category?: string | null;
};

export function businessInCategories(b: BizLike, cats: Category[]): boolean {
  if (!cats.length) return false;
  const ids = new Set(cats.map(c => resolveCategoryId(c)));
  const names = new Set(cats.map(c => c.categoryName.trim().toLowerCase()));
  if (b.categories?.length) {
    return b.categories.some(c => {
      const id = c.categoryId ?? c.id;
      if (id != null && ids.has(Number(id))) return true;
      return !!c.categoryName && names.has(c.categoryName.trim().toLowerCase());
    });
  }
  return !!b.category && names.has(b.category.trim().toLowerCase());
}

/** A Lucide icon that fits the category's name (falls back to a tag). */
const ICONS: [RegExp, LucideIcon][] = [
  [/electric|power|solar/i, Zap],
  [/travel|tour|flight|holiday/i, Plane],
  [/bake|cake|sweet|dessert/i, Cake],
  [/caf[eé]|coffee|tea/i, Coffee],
  [/restaurant|food|dining|catering|kitchen/i, UtensilsCrossed],
  [/salon|beauty|spa|wellness|fitness|gym/i, Heart],
  [/doctor|clinic|hospital|health|medical|dental|pharma/i, Stethoscope],
  [/fashion|cloth|apparel|boutique|footwear/i, ShoppingBag],
  [/retail|shop|store|mart|grocery|supermarket/i, Store],
  [/event|wedding|party|entertain/i, Ticket],
  [/real ?estate|property|home|interior|furniture|construction/i, House],
  [/consult|account|legal|lawyer|\bca\b|tax/i, Users],
  [/insurance|security/i, Shield],
  [/market|advert|digital|media/i, Megaphone],
  [/print|stationery/i, FileText],
  [/auto|car|bike|vehicle|garage/i, Car],
  [/school|coach|tuition|education|training|class/i, GraduationCap],
  [/repair|service|plumb|carpent|mechanic|clean/i, Wrench],
  [/business|office|it\b|software|tech/i, Briefcase],
];

export function categoryIcon(name: string): LucideIcon {
  return ICONS.find(([re]) => re.test(name))?.[1] ?? Tag;
}
