import type { FoodLog } from './types';

export type FoodKind = 'vegan' | 'vegetarian' | 'egg' | 'non_veg';
export interface CommonFood {
  name: string;
  serving: string;
  kcal: number;
  protein_g: number;
  kind: FoodKind;
}
const f = (name: string, serving: string, kcal: number, protein_g: number, kind: FoodKind = 'vegan'): CommonFood => ({ name, serving, kcal, protein_g, kind });

/**
 * Typical home portions. All ESTIMATES: recipes, oil and portion sizes vary widely.
 * Shown as such everywhere. For exact values, add the food from its packet label.
 */
export const COMMON_FOODS: CommonFood[] = [
  f('Roti / chapati', '1 medium (40 g)', 120, 3.5), f('Paratha, plain', '1 medium', 220, 4.5), f('Aloo paratha', '1 medium', 290, 6), f('Naan', '1 piece', 270, 8, 'vegetarian'),
  f('Cooked white rice', '1 cup (150 g)', 195, 4), f('Cooked brown rice', '1 cup (150 g)', 185, 4), f('Jeera rice', '1 cup', 240, 4.5), f('Curd rice', '1 bowl', 250, 7, 'vegetarian'),
  f('Veg biryani', '1 plate (250 g)', 380, 9), f('Chicken biryani', '1 plate (300 g)', 500, 26, 'non_veg'), f('Veg pulao', '1 cup', 250, 5),
  f('Idli', '1 piece', 60, 2), f('Dosa, plain', '1 medium', 135, 3), f('Masala dosa', '1 medium', 280, 6), f('Pesarattu', '1 medium', 160, 8), f('Uttapam', '1 medium', 200, 5), f('Medu vada', '1 piece', 135, 4),
  f('Upma', '1 bowl (200 g)', 250, 6), f('Poha', '1 bowl (180 g)', 250, 5), f('Pongal', '1 bowl', 300, 8, 'vegetarian'),
  f('Sambar', '1 bowl (200 ml)', 130, 6), f('Dal, cooked', '1 bowl (200 ml)', 180, 10), f('Dal makhani', '1 bowl', 280, 11, 'vegetarian'), f('Rasam', '1 bowl', 50, 2), f('Coconut chutney', '2 tbsp', 80, 1),
  f('Rajma masala', '1 bowl', 230, 12), f('Chole', '1 bowl', 270, 12), f('Mixed vegetable curry', '1 bowl', 150, 4), f('Aloo gobi', '1 bowl', 170, 4), f('Palak paneer', '1 bowl', 280, 14, 'vegetarian'), f('Paneer butter masala', '1 bowl', 380, 15, 'vegetarian'),
  f('Paneer', '100 g', 290, 18, 'vegetarian'), f('Tofu', '100 g', 120, 12), f('Soya chunks, dry', '30 g', 105, 15.5), f('Sprouts', '1 cup (100 g)', 100, 8), f('Roasted chana', '30 g', 110, 6), f('Peanuts', '30 g', 170, 7.5), f('Almonds', '10 pieces', 70, 2.5),
  f('Egg, boiled', '1 large', 75, 6.3, 'egg'), f('Egg white, boiled', '1 large', 17, 3.6, 'egg'), f('Omelette', '2 eggs', 200, 13, 'egg'), f('Egg curry', '1 bowl, 2 eggs', 280, 14, 'egg'),
  f('Chicken breast, cooked', '100 g', 165, 31, 'non_veg'), f('Chicken curry', '1 bowl (200 g)', 300, 25, 'non_veg'), f('Tandoori chicken', '1 leg piece', 220, 25, 'non_veg'), f('Fish curry', '1 bowl (200 g)', 240, 23, 'non_veg'), f('Mutton curry', '1 bowl (200 g)', 360, 26, 'non_veg'),
  f('Milk, toned', '1 glass (250 ml)', 150, 8, 'vegetarian'), f('Curd', '1 bowl (150 g)', 95, 5, 'vegetarian'), f('Buttermilk', '1 glass', 40, 2, 'vegetarian'), f('Lassi, sweet', '1 glass', 220, 6, 'vegetarian'), f('Tea with milk and sugar', '1 cup', 70, 1.5, 'vegetarian'), f('Coffee with milk and sugar', '1 cup', 80, 2, 'vegetarian'), f('Ghee', '1 tsp', 45, 0, 'vegetarian'),
  f('Banana', '1 medium', 105, 1.3), f('Apple', '1 medium', 95, 0.5), f('Mango', '1 cup, cut', 100, 1.4), f('Papaya', '1 cup, cut', 60, 0.7), f('Oats, dry', '40 g', 150, 5), f('Bread', '1 slice', 75, 2.5),
  f('Samosa', '1 piece', 260, 4), f('Pakora', '4 pieces', 250, 6), f('Vada pav', '1 piece', 300, 7), f('Pav bhaji', '1 plate', 400, 10, 'vegetarian'), f('Dhokla', '2 pieces', 160, 6), f('Gulab jamun', '1 piece', 150, 2, 'vegetarian'),
];

const ORDER: FoodKind[] = ['vegan', 'vegetarian', 'egg', 'non_veg'];
/** Hide foods that do not fit the diet you recorded. */
export function foodsFor(diet: string[]): CommonFood[] {
  const max: FoodKind = diet.includes('vegan') ? 'vegan' : diet.includes('vegetarian') ? 'vegetarian' : diet.includes('eggetarian') ? 'egg' : 'non_veg';
  return COMMON_FOODS.filter((x) => ORDER.indexOf(x.kind) <= ORDER.indexOf(max));
}

export interface DayTotals {
  kcal: number;
  protein: number;
  /** Share of the calories that comes from packet labels, 0..1. Null when nothing is logged. */
  labelShare: number | null;
}
export function dayTotals(logs: FoodLog[], day: string): DayTotals {
  const mine = logs.filter((l) => l.eaten_on === day);
  const kcal = (list: FoodLog[]) => list.reduce((t, l) => t + l.kcal * l.quantity, 0);
  const total = kcal(mine);
  return {
    kcal: Math.round(total),
    protein: Math.round(mine.reduce((t, l) => t + l.protein_g * l.quantity, 0)),
    labelShare: total ? kcal(mine.filter((l) => l.value_source === 'label')) / total : null,
  };
}

/** Catches typing mistakes: protein has 4 kcal per gram, so it cannot exceed the calories. */
export function foodProblem(name: string, kcal: number | null, protein: number | null): string | null {
  if (!name.trim()) return 'Enter a name.';
  if (kcal === null || kcal > 5000) return 'Enter the calories for one serving (0 to 5000).';
  if (protein === null || protein > 500) return 'Enter the protein for one serving in grams.';
  if (protein * 4 > kcal * 1.15 + 5) return 'That is more protein than the calories allow. Check both numbers.';
  return null;
}
