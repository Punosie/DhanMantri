import { useSize } from "../lib/useSize";

/** Draws its children at a real screen's size, then scales them down to fit. */
function Screen({ width, height, children }) {
  const [ref, size] = useSize();
  return (
    <div ref={ref} className="screen relative overflow-hidden bg-ground text-text" style={{ aspectRatio: `${width} / ${height}` }}>
      {size && (
        <div className="absolute top-0 left-0 flex origin-top-left flex-col" style={{ width, height, transform: `scale(${size.width / width})` }}>
          {children}
        </div>
      )}
    </div>
  );
}

const Picture = ({ src, width, height }) => <img src={src} width={width} height={height} alt="" loading="lazy" decoding="async" className="block w-full" />;

/** A laptop showing a picture of the app, or live content drawn at 1440 x 900. */
export function Laptop({ src, children, className = "", screenName }) {
  return (
    <div className={className}>
      <div className="rounded-t-[1.6em] bg-[#0b080e] p-[1.1em] pt-[1.5em] shadow-[0_0_0_1px_rgb(255_255_255/0.14)_inset,0_2.5em_5em_rgb(20_16_25/0.35)]">
        <span className="absolute top-[0.6em] left-1/2 size-[0.35em] rounded-full bg-[#3a3342]" />
        <div className="overflow-hidden rounded-[0.5em]" style={{ viewTransitionName: screenName }}>
          {src ? <Picture src={src} width={1440} height={900} /> : <Screen width={1440} height={900}>{children}</Screen>}
        </div>
      </div>
      <div className="relative -mx-[5.5%] h-[1.5em] rounded-t-[0.2em] rounded-b-[1.4em] bg-[#332b3b] shadow-[0_0.1em_0_rgb(255_255_255/0.22)_inset,0_1.4em_2em_rgb(20_16_25/0.3)]">
        <span className="absolute top-0 left-1/2 h-[0.55em] w-[9em] -translate-x-1/2 rounded-b-[0.5em] bg-[#1d1723]" />
      </div>
    </div>
  );
}

/** A phone, 390 x 844 inside. */
export function Phone({ src, children, className = "" }) {
  return (
    <div className={`rounded-[2.9em] bg-[#0b080e] p-[0.65em] shadow-[0_0_0_1px_rgb(255_255_255/0.2)_inset,0_1.5em_3.5em_rgb(20_16_25/0.45)] ${className}`}>
      <div className="overflow-hidden rounded-[2.3em]">
        {src ? <Picture src={src} width={390} height={844} /> : <Screen width={390} height={844}>{children}</Screen>}
      </div>
    </div>
  );
}
