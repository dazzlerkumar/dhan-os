import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import pathsConfig from "@/app/config/route-paths";

interface UnderConstructionProps {
  section: string;
  title: string;
  description: string;
  plannedItems: string[];
  secondaryHref?: string;
  secondaryLabel?: string;
}

export default function UnderConstruction({
  section,
  title,
  description,
  plannedItems,
  secondaryHref,
  secondaryLabel,
}: UnderConstructionProps) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/80 bg-card px-6 py-12 shadow-sm sm:px-10 sm:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[28rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative mx-auto flex max-w-xl flex-col items-center text-center">
        <div className="mb-8 flex w-full max-w-xs items-center justify-center">
          <svg
            viewBox="0 0 320 200"
            className="h-auto w-full"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="uc-grid"
                width="16"
                height="16"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 16 0 L 0 0 0 16"
                  stroke="var(--border)"
                  strokeWidth="0.7"
                  strokeOpacity="0.55"
                />
              </pattern>
              <linearGradient id="uc-card-glow" x1="0" y1="0" x2="1" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--primary)"
                  stopOpacity="0.18"
                />
                <stop
                  offset="100%"
                  stopColor="var(--chart-2)"
                  stopOpacity="0.06"
                />
              </linearGradient>
            </defs>

            <rect
              x="24"
              y="18"
              width="272"
              height="156"
              rx="18"
              fill="url(#uc-grid)"
              stroke="var(--border)"
              strokeDasharray="4 4"
            />

            <line
              x1="44"
              y1="158"
              x2="276"
              y2="158"
              stroke="var(--border)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            <rect
              x="62"
              y="98"
              width="124"
              height="60"
              rx="10"
              fill="var(--background)"
              stroke="var(--border)"
              strokeWidth="1.2"
            />
            <rect
              x="76"
              y="112"
              width="42"
              height="7"
              rx="3.5"
              fill="var(--muted-foreground)"
              fillOpacity="0.35"
            />
            <rect
              x="76"
              y="128"
              width="20"
              height="18"
              rx="4"
              fill="var(--chart-1)"
              fillOpacity="0.75"
            />
            <rect
              x="104"
              y="121"
              width="20"
              height="25"
              rx="4"
              fill="var(--chart-2)"
              fillOpacity="0.75"
            />
            <rect
              x="132"
              y="114"
              width="20"
              height="32"
              rx="4"
              fill="var(--chart-3)"
              fillOpacity="0.8"
            />
            <rect
              x="160"
              y="133"
              width="12"
              height="13"
              rx="3"
              fill="var(--muted)"
            />

            <rect
              x="104"
              y="56"
              width="82"
              height="34"
              rx="9"
              fill="url(#uc-card-glow)"
              stroke="var(--primary)"
              strokeWidth="1.3"
              strokeDasharray="4 3"
            />
            <rect
              x="116"
              y="67"
              width="34"
              height="6"
              rx="3"
              fill="var(--primary)"
              fillOpacity="0.65"
            />
            <rect
              x="116"
              y="78"
              width="52"
              height="4"
              rx="2"
              fill="var(--foreground)"
              fillOpacity="0.22"
            />

            <line
              x1="234"
              y1="158"
              x2="234"
              y2="34"
              stroke="var(--foreground)"
              strokeOpacity="0.55"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="226"
              y1="158"
              x2="242"
              y2="158"
              stroke="var(--foreground)"
              strokeOpacity="0.55"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="126"
              y1="38"
              x2="262"
              y2="38"
              stroke="var(--foreground)"
              strokeOpacity="0.55"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="234"
              y1="34"
              x2="160"
              y2="38"
              stroke="var(--border)"
              strokeWidth="1.2"
            />
            <line
              x1="234"
              y1="34"
              x2="256"
              y2="38"
              stroke="var(--border)"
              strokeWidth="1.2"
            />
            <rect
              x="252"
              y="33"
              width="14"
              height="10"
              rx="2"
              fill="var(--chart-2)"
              fillOpacity="0.85"
            />
            <line
              x1="145"
              y1="38"
              x2="145"
              y2="56"
              stroke="var(--primary)"
              strokeWidth="1.4"
              strokeDasharray="3 2"
            />
            <circle cx="145" cy="56" r="3" fill="var(--primary)" />

            <rect
              x="202"
              y="132"
              width="18"
              height="26"
              rx="2"
              fill="var(--chart-2)"
              fillOpacity="0.22"
              stroke="var(--chart-2)"
              strokeWidth="1.1"
            />
            <line
              x1="204"
              y1="141"
              x2="218"
              y2="141"
              stroke="var(--chart-2)"
              strokeWidth="2"
            />
            <line
              x1="204"
              y1="149"
              x2="218"
              y2="149"
              stroke="var(--chart-2)"
              strokeWidth="2"
            />

            <circle
              cx="60"
              cy="48"
              r="14"
              stroke="var(--chart-3)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <circle
              cx="60"
              cy="48"
              r="4"
              fill="var(--chart-3)"
              fillOpacity="0.85"
            />
          </svg>
        </div>

        <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.08em] text-primary uppercase">
          {section} · Under construction
        </span>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>

        <p className="mt-2.5 max-w-md text-sm text-muted-foreground">
          {description}
        </p>

        {plannedItems.length > 0 ? (
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {plannedItems.map((item) => (
              <li
                key={item}
                className="rounded-full border border-border/80 bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground/80"
              >
                {item}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href={pathsConfig.main.dashboard}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>

          {secondaryHref && secondaryLabel ? (
            <Link
              href={secondaryHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border/80 bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
            >
              <span>{secondaryLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
