import Link from "next/link";

export interface TabItem {
  label: string;
  href: string;
  active?: boolean;
}

export interface ActionItem {
  label: string;
  href?: string;
  onClick?: () => void;
  primary?: boolean;
}

interface ScreenScaffoldProps {
  title: string;
  subtitle: string;
  tabs?: TabItem[];
  actions?: ActionItem[];
  workflowNote?: string;
  pageNumber?: string;
  children: React.ReactNode;
}

export function ScreenScaffold({
  title,
  subtitle,
  tabs,
  actions,
  children,
}: ScreenScaffoldProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#12313d]">{title}</h1>
          <p className="text-xs font-medium text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        {actions && actions.length > 0 && (
          <div className="no-print flex flex-wrap gap-2">
            {actions.map((act, idx) =>
              act.href ? (
                <Link
                  key={idx}
                  href={act.href}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors border ${
                    act.primary
                      ? "bg-[#0b7b79] text-white border-[#0b7b79] hover:bg-[#096362]"
                      : "bg-white text-[#12313d] border-[#dce7ea] hover:bg-slate-50"
                  }`}
                >
                  {act.label}
                </Link>
              ) : (
                <button
                  key={idx}
                  type="button"
                  onClick={act.onClick}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors border cursor-pointer ${
                    act.primary
                      ? "bg-[#0b7b79] text-white border-[#0b7b79] hover:bg-[#096362]"
                      : "bg-white text-[#12313d] border-[#dce7ea] hover:bg-slate-50"
                  }`}
                >
                  {act.label}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {tabs && tabs.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-[#dce7ea] pb-3">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors border ${
                tab.active
                  ? "bg-[#0b7b79] text-white border-[#0b7b79]"
                  : "bg-white text-[#12313d] border-[#dce7ea] hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      )}

      <div className="space-y-4">{children}</div>
    </div>
  );
}
