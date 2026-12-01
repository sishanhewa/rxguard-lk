"use client";

interface BarPoint {
  label: string;
  value: number;
  alert?: boolean;
}

interface BarChartProps {
  title: string;
  data: BarPoint[];
  threshold?: number;
  maxValue?: number;
  height?: number;
}

export function BarChart({ title, data, threshold, maxValue, height = 168 }: BarChartProps) {
  const max = maxValue ?? Math.max(...data.map((d) => d.value), threshold ?? 0, 1) * 1.15;
  const ticks = [0, Math.round(max / 3), Math.round((max * 2) / 3), Math.round(max)];
  const thresholdPct = threshold !== undefined ? Math.min(100, (threshold / max) * 100) : null;

  return (
    <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
      <div className="mb-3 text-sm font-bold text-[#142a33]">{title}</div>
      <div className="relative flex gap-3" style={{ height }}>
        <div className="flex flex-col justify-between pb-6 text-right text-[11px] text-slate-400 select-none w-8 shrink-0">
          {[...ticks].reverse().map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
        <div className="relative flex-1 flex flex-col">
          <div className="relative flex-1 border-b border-slate-200 flex items-end justify-around gap-2 px-1">
            {[0.33, 0.66, 1].map((line, i) => (
              <div
                key={i}
                className="pointer-events-none absolute inset-x-0 border-t border-slate-100"
                style={{ bottom: `${line * 100}%` }}
              />
            ))}
            {thresholdPct !== null && (
              <div
                className="pointer-events-none absolute inset-x-0 border-t-2 border-rose-700/70 z-10"
                style={{ bottom: `${thresholdPct}%` }}
              />
            )}
            {data.map((item, idx) => {
              const pct = Math.max(4, Math.min(100, (item.value / max) * 100));
              return (
                <div key={idx} className="relative z-10 flex flex-1 flex-col items-center justify-end h-full">
                  <span
                    className={`mb-1 text-[11px] font-bold ${
                      item.alert ? "text-rose-700" : "text-[#0b7b79]"
                    }`}
                  >
                    {Number.isInteger(item.value) ? item.value : item.value.toFixed(2).replace(/\.00$/, "")}
                  </span>
                  <div
                    className={`w-full max-w-[34px] rounded-t-md transition-all duration-300 ${
                      item.alert ? "bg-rose-700" : "bg-[#0b7b79]"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-around gap-2 pt-1.5 px-1">
            {data.map((item, idx) => (
              <span key={idx} className="flex-1 text-center text-[11px] text-slate-500 truncate">
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
