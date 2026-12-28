export type DishGroup = 'star' | 'gem' | 'crowd' | 'leftover';

// The labeled sample menu from menuwright.com: one month at a made-up trattoria.
// Source: smynkr/MenuMakeover, frontend/src/lib/sample-menu.ts.
const SAMPLE = [
  { name: 'Margherita Pizza', price: 16, cost: 4.2, sold: 420 },
  { name: 'Ribeye Steak', price: 34, cost: 11.5, sold: 95 },
  { name: 'Lobster Ravioli', price: 26, cost: 7.8, sold: 210 },
  { name: 'Fish & Chips', price: 18, cost: 5.1, sold: 240 },
  { name: 'Mushroom Risotto', price: 19, cost: 3.4, sold: 70 },
  { name: 'Kids Pasta', price: 9.5, cost: 3.9, sold: 150 },
  { name: 'Garlic Bread', price: 7, cost: 1.1, sold: 380 },
  { name: 'Caesar Salad', price: 12, cost: 2.8, sold: 260 },
  { name: 'Truffle Arancini', price: 14, cost: 3.1, sold: 65 },
  { name: 'Soup of the Day', price: 8, cost: 2.6, sold: 55 },
  { name: 'Tiramisu', price: 9, cost: 2.2, sold: 180 },
  { name: 'House Red', price: 11, cost: 3, sold: 310 },
];

const cents = (value: number) => Math.round(value * 100) / 100;
const total = SAMPLE.reduce((sum, dish) => sum + dish.sold, 0);

/** The method's two cutoffs, as the menu matrix guide describes them. */
export const popularShare = cents((1 / SAMPLE.length) * 0.7);
export const averageMargin = cents(
  SAMPLE.reduce((sum, dish) => sum + dish.sold * (dish.price - dish.cost), 0) / total,
);

export const sampleDishes = SAMPLE.map((dish) => {
  const share = dish.sold / total;
  const margin = cents(dish.price - dish.cost);
  const popular = cents(share) >= popularShare;
  const profitable = margin >= averageMargin;
  const group: DishGroup = popular
    ? profitable ? 'star' : 'crowd'
    : profitable ? 'gem' : 'leftover';
  return { ...dish, share, margin, group };
});
