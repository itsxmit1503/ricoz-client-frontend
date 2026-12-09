"use client";

import { Play, Pause, Clock, Film, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface Chapter {
  id: string;
  timeLabel: string;
  startSec: number;
  title: string;
  summary: string;
}

const CHAPTERS: Chapter[] = [
  {
    id: "opening",
    timeLabel: "00:00",
    startSec: 0,
    title: "Introduction & Floor Challenge",
    summary: "Why disconnected spreadsheets and tools slow down plant teams.",
  },
  {
    id: "cockpit",
    timeLabel: "00:20",
    startSec: 19.99,
    title: "Workcell Telemetry & Digital Twin",
    summary: "Live spindle, thermal, and hydraulic monitoring from the cockpit.",
  },
  {
    id: "pillars",
    timeLabel: "00:34",
    startSec: 34.1,
    title: "Four Manufacturing Pillars",
    summary: "Production, Equipment Fleet, Quality Compliance, and Supply Chain.",
  },
  {
    id: "pipeline",
    timeLabel: "00:57",
    startSec: 57.26,
    title: "Four-Stage Closed-Loop Flow",
    summary: "BOM sourcing through capacity planning, floor runs, and QA audit.",
  },
  {
    id: "dashboard",
    timeLabel: "01:14",
    startSec: 73.61,
    title: "Operations Command Dashboard",
    summary: "All twelve workspaces unified with responsive mobile navigation.",
  },
  {
    id: "admin",
    timeLabel: "01:31",
    startSec: 90.83,
    title: "Admin Governance & Audit Trail",
    summary: "User directory, role controls, master data counts, and audit logs.",
  },
  {
    id: "value",
    timeLabel: "01:47",
    startSec: 107.11,
    title: "Isolation, Security & Readiness",
    summary: "User-scoped records, role checks, and verified schemas end to end.",
  },
];

export default function LandingOnboardingVideo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [preloadMode, setPreloadMode] = useState<"none" | "metadata">("none");

  // Cross-browser lazy-load fallback for Firefox & Safari alongside native loading="lazy"
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPreloadMode("metadata");
          observer.disconnect();
        }
      },
      { rootMargin: "250px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handlePlayToggle = () => {
    const video = videoRef.current;
    if (!video) return;
    setPreloadMode("metadata");
    if (video.paused || video.ended) {
      void video.play();
    } else {
      video.pause();
    }
  };

  const jumpToChapter = (startSec: number) => {
    const video = videoRef.current;
    if (!video) return;
    setPreloadMode("metadata");
    video.currentTime = startSec;
    setCurrentTime(startSec);
    setHasStarted(true);
    void video.play();
  };

  const activeChapter =
    [...CHAPTERS].reverse().find((ch) => currentTime >= ch.startSec - 0.35) ?? CHAPTERS[0];

  return (
    <section
      id="onboarding"
      ref={containerRef}
      className="relative border-t border-slate-800/80 bg-[#070b13] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-300">
              <Film className="h-3.5 w-3.5 text-blue-400" />
              <span>Customer Onboarding // Walkthrough</span>
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
              See Ricoz MFG in action.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Take a guided 2-minute tour through shop-floor dispatch, equipment monitoring,
              quality tracking, and administrator governance before you launch your plant workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0c111e] px-3 py-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-400" />
              <span>Duration: 02:05</span>
            </span>
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121826] px-3.5 py-1.5 font-sans text-xs font-semibold text-white transition hover:border-blue-500/50 hover:bg-slate-800"
            >
              <span>Create Account</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Player + Chapter Guide Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Primary Video Container */}
          <div className="min-w-0 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b101c] shadow-2xl">
              {/* Top Window Strip */}
              <div className="flex items-center justify-between border-b border-slate-800 bg-[#080d17] px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isPlaying ? "bg-emerald-400 animate-pulse motion-reduce:animate-none" : "bg-blue-400"
                    }`}
                  />
                  <span className="truncate font-mono text-[11px] font-bold uppercase tracking-wider text-slate-200">
                    Onboarding Walkthrough // {activeChapter.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handlePlayToggle}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-700 bg-[#0e1526] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-200 transition hover:border-blue-500/60 hover:text-white"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3 w-3 text-amber-400" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-blue-400" />
                      <span>{hasStarted ? "Resume" : "Play Tour"}</span>
                    </>
                  )}
                </button>
              </div>

              {/* 16:9 Responsive Video Frame */}
              <div className="relative aspect-video w-full bg-black">
                <video
                  ref={videoRef}
                  controls
                  playsInline
                  preload={preloadMode}
                  poster="/images/onboarding-poster.jpg"
                  width={1280}
                  height={720}
                  // @ts-expect-error -- Native video loading="lazy" supported in Chromium, with IntersectionObserver fallback above
                  loading="lazy"
                  aria-label="Ricoz MFG Customer Onboarding Walkthrough Video"
                  onPlay={() => {
                    setHasStarted(true);
                    setIsPlaying(true);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="h-full w-full object-contain"
                >
                  <source src="/videos/ricoz-onboarding.mp4" type="video/mp4" />
                  Your browser does not support embedded HTML5 video.
                </video>

                {/* Crisp Center Play Overlay before first start */}
                {!hasStarted && (
                  <button
                    type="button"
                    onClick={handlePlayToggle}
                    aria-label="Play Ricoz MFG onboarding walkthrough video"
                    className="group absolute inset-0 flex flex-col items-center justify-center px-3 bg-slate-950/35 transition hover:bg-slate-950/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    <span className="flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full border border-blue-400/50 bg-blue-600/95 text-white shadow-xl shadow-blue-950/60 transition-transform duration-150 group-hover:scale-105">
                      <Play className="ml-0.5 h-5 w-5 sm:h-7 sm:w-7 fill-current" />
                    </span>
                    <span className="mt-2.5 max-w-full truncate rounded-full border border-slate-700/90 bg-[#080d17]/95 px-3 py-1 font-mono text-[11px] sm:text-xs font-semibold text-white shadow-md">
                      Watch Onboarding Walkthrough (02:05)
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Chapter Index */}
          <div className="min-w-0 lg:col-span-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0b101c] p-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-200">
                  Walkthrough Chapters
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {CHAPTERS.length} Topics
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                {CHAPTERS.map((chapter) => {
                  const isActive = activeChapter.id === chapter.id && hasStarted;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => jumpToChapter(chapter.startSec)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isActive
                          ? "border-blue-500/50 bg-blue-600/15"
                          : "border-slate-800/80 bg-[#080d17] hover:border-slate-700 hover:bg-[#0e1526]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{chapter.title}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isActive
                              ? "bg-blue-500/25 text-blue-300"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {chapter.timeLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                        {chapter.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
