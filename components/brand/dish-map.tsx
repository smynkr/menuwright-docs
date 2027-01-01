import type { CSSProperties } from 'react';
import { GuideScroller } from '../guide-scroller';
import { averageMargin, type DishGroup, popularShare, sampleDishes } from '@/lib/sample-dishes';

const GROUPS: Record<DishGroup, { one: string; many: string; corner: string }> = {
  gem: { one: 'Hidden Gem', many: 'Hidden Gems', corner: 'left-0 top-0' },
  star: { one: 'Star', many: 'Stars', corner: 'right-0 top-0' },
  leftover: { one: 'Leftover', many: 'Leftovers', corner: 'bottom-0 left-0' },
  crowd: { one: 'Crowd Pleaser', many: 'Crowd Pleasers', corner: 'bottom-0 right-0' },
};

// Where a name sits next to its dot, so none overlap down to 320 px. Right unless listed.
const NAME_SIDE: Record<string, 'left' | 'above' | 'below' | 'below-start'> = {
  'Margherita Pizza': 'above',
  'Fish & Chips': 'left',
  'Garlic Bread': 'below',
  'Soup of the Day': 'below-start',
};

const X_MAX = 0.21;
const Y_MIN = 2;
const Y_MAX = 25;
const left = (share: number) => `${(share / X_MAX) * 100}%`;
const bottom = (margin: number) => `${((margin - Y_MIN) / (Y_MAX - Y_MIN)) * 100}%`;

/**
 * The dish map, drawn as text and boxes so it stays sharp and readable on a
 * phone. lib/sample-dishes.ts sorts the dishes with the method the guides describe.
 */
export function DishMap({ caption }: { caption?: string }) {
  return (
    <figure className="mw-map not-prose">
      <p className="mw-map-y">Earns more per order ↑</p>
      <p className="mw-map-hint">Scroll sideways to see the full dish map.</p>
      <GuideScroller className="mw-map-window" label="Dish map">
        <div
          aria-hidden="true"
          className="mw-map-plot"
          style={{ '--x': left(popularShare), '--y': bottom(averageMargin) } as CSSProperties}
        >
          {(Object.keys(GROUPS) as DishGroup[]).map((group) => (
            <span key={group} className={`mw-map-group ${GROUPS[group].corner}`}>
              {GROUPS[group].many}
            </span>
          ))}
          {sampleDishes.map((dish) => (
            <span
              key={dish.name}
              className="mw-map-dish"
              data-group={dish.group}
              data-side={NAME_SIDE[dish.name]}
              style={{ left: left(dish.share), bottom: bottom(dish.margin) }}
              title={`${dish.name}: ${dish.sold} sold, $${dish.margin.toFixed(2)} left per order after food cost`}
            >
              <span>{dish.name}</span>
            </span>
          ))}
        </div>
        {/* A table ignores the sr-only width, so the wrapper carries the class. */}
        <div className="sr-only">
          <table>
            <caption>The same dishes as a table</caption>
            <thead>
              <tr>
                <th scope="col">Dish</th>
                <th scope="col">Sold in a month</th>
                <th scope="col">Left per order after food cost</th>
                <th scope="col">Group</th>
              </tr>
            </thead>
            <tbody>
              {sampleDishes.map((dish) => (
                <tr key={dish.name}>
                  <th scope="row">{dish.name}</th>
                  <td>{dish.sold}</td>
                  <td>${dish.margin.toFixed(2)}</td>
                  <td>{GROUPS[dish.group].one}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GuideScroller>
      <p className="mw-map-x">Sells more →</p>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
