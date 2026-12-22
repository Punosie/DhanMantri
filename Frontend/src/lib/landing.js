// The first screen's words and classes. scripts/prerender.mjs writes the same markup
// into the HTML, so the headline is on screen before the app has loaded.
export const HERO = {
  title: "See the whole market at once",
  text: "A free, open source home for the NIFTY 50: a daily heatmap, 25 years of charts, comparisons and a practice portfolio.",
  section: "on-brand relative -mt-px flex min-h-[calc(100dvh-4.5rem)] flex-col overflow-clip bg-ground text-text max-md:min-h-0",
  row: "page relative flex flex-1 items-center max-md:pt-6",
  copy: "relative z-1 md:w-[36vw] md:max-w-[34rem] md:pb-4",
  heading: "text-[clamp(3rem,min(5.3vw,11dvh),5.4rem)] leading-[0.98] font-extrabold tracking-[-0.02em]",
  lead: "mt-6 max-w-[27rem] text-lg leading-snug font-medium md:text-xl",
};
