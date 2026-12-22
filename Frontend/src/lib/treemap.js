// Squarified treemap (Bruls, Huizing, van Wijk): keeps tiles close to square.

const worstRatio = (row, sum, side) => {
  const thickness = sum / side;
  return Math.max(...row.map(({ area }) => Math.max(thickness ** 2 / area, area / thickness ** 2)));
};

/** Lays out items with a positive `weight` inside a rectangle; largest first. */
export const squarify = (items, { x, y, w, h }) => {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  if (!total || w <= 0 || h <= 0) return [];
  const queue = items
    .map((item) => ({ item, area: (item.weight / total) * w * h }))
    .sort((a, b) => b.area - a.area);

  const tiles = [];
  while (queue.length) {
    const side = Math.min(w, h);
    const row = [queue.shift()];
    let sum = row[0].area;
    while (queue.length && worstRatio([...row, queue[0]], sum + queue[0].area, side) <= worstRatio(row, sum, side)) {
      sum += queue[0].area;
      row.push(queue.shift());
    }
    const thickness = sum / side;
    let offset = 0;
    for (const { item, area } of row) {
      const length = area / thickness;
      tiles.push(w >= h
        ? { item, x, y: y + offset, w: thickness, h: length }
        : { item, x: x + offset, y, w: length, h: thickness });
      offset += length;
    }
    if (w >= h) { x += thickness; w -= thickness; } else { y += thickness; h -= thickness; }
  }
  return tiles;
};
