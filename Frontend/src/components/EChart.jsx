import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, CandlestickChart, LineChart } from "echarts/charts";
import { AxisPointerComponent, DataZoomComponent, GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

// Only what the charts draw, instead of the full ECharts bundle
echarts.use([LineChart, CandlestickChart, BarChart, GridComponent, TooltipComponent, AxisPointerComponent, DataZoomComponent, MarkLineComponent, CanvasRenderer]);

/** `zoom` is [first, last] visible index; changing it moves the view without redrawing the data. */
export default function EChart({ option, zoom, label, className }) {
  const holder = useRef(null);
  const chart = useRef(null);

  useEffect(() => {
    const instance = echarts.init(holder.current);
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(holder.current);
    return () => { observer.disconnect(); instance.dispose(); };
  }, []);

  const [start, end] = zoom ?? [];
  useEffect(() => {
    const view = start === undefined ? {} : { dataZoom: option.dataZoom.map((z) => ({ ...z, startValue: start, endValue: end })) };
    chart.current.setOption({ ...option, ...view }, { notMerge: true });
    // The view alone is moved by the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [option]);

  useEffect(() => {
    if (start !== undefined) chart.current.dispatchAction({ type: "dataZoom", startValue: start, endValue: end });
  }, [start, end]);

  return <div ref={holder} role="img" aria-label={label} className={className} />;
}
