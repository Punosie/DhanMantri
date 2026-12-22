import { weekday } from "./format";

/** The periods the heatmap can show. `full` is the change that gets the strongest colour. */
export const PERIODS = [
  { id: "day", label: "Day", full: 2, spoken: (date) => `on ${weekday(date)}`, changeOf: (s) => s.quote.changePct },
  { id: "1m", label: "Month", full: 9, spoken: () => "over the past month", changeOf: (s) => s.returns["1m"] },
  { id: "1y", label: "Year", full: 28, spoken: () => "over the past year", changeOf: (s) => s.returns["1y"] },
];

const headline = (rose, total, spoken) => {
  if (rose >= total * 0.75) return `Up almost everywhere: ${rose} of ${total} stocks rose ${spoken}`;
  if (rose <= total * 0.25) return `Down almost everywhere: ${total - rose} of ${total} stocks fell ${spoken}`;
  return rose >= total / 2 ? `${rose} of ${total} stocks rose ${spoken}` : `${total - rose} of ${total} stocks fell ${spoken}`;
};

/** The day, month or year in one sentence. */
export const headlineFor = (period, members, lastDate) => {
  const changes = members.map(period.changeOf).filter((change) => change != null);
  return headline(changes.filter((change) => change > 0).length, changes.length, period.spoken(lastDate));
};

/** Stocks with a known change, best first. */
export const ranked = (members, changeOf) => members
  .filter((s) => changeOf(s) != null)
  .sort((a, b) => changeOf(b) - changeOf(a));
