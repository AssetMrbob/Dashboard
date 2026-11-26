"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  Layers,
  Search,
  Bell,
  Check,
  Eye,
  Clock,
  RotateCw,
  MoreHorizontal,
  Plus,
  Trash2,
  Mail,
  LayoutGrid,
  Users,
  Briefcase,
  CheckCircle2,
  X,
  Sparkles,
  Calendar,
  MessageSquare,
  FolderKanban,
  Settings,
  HelpCircle,
  Menu,
  ArrowUpRight,
  Video,
  FileText,
  Palette,
  TrendingUp,
  Target,
  Flame,
  CheckCheck,
} from "lucide-react";

// ==========================================
// AVATAR COMPONENT (CSP SAFE, PASTEL & FUN)
// ==========================================

const AVATAR_PALETTES = [
  { bg: "bg-blue-100 text-blue-700 ring-blue-300", emoji: "👨‍💻" },
  { bg: "bg-rose-100 text-rose-700 ring-rose-300", emoji: "👩‍🎨" },
  { bg: "bg-amber-100 text-amber-800 ring-amber-300", emoji: "🧑‍💼" },
  { bg: "bg-emerald-100 text-emerald-800 ring-emerald-300", emoji: "👩‍🔬" },
  { bg: "bg-purple-100 text-purple-700 ring-purple-300", emoji: "🧑‍🎨" },
  { bg: "bg-sky-100 text-sky-700 ring-sky-300", emoji: "👨‍🚀" },
  { bg: "bg-pink-100 text-pink-700 ring-pink-300", emoji: "👩‍💻" },
  { bg: "bg-indigo-100 text-indigo-700 ring-indigo-300", emoji: "⚡" },
];

export function PlayfulAvatar({
  name,
  role,
  size = "md",
  className,
}: {
  name: string;
  role?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const charCode = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const p = AVATAR_PALETTES[charCode % AVATAR_PALETTES.length];
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sizeClasses = {
    sm: "h-7 w-7 text-[10px]",
    md: "h-9 w-9 text-xs",
    lg: "h-11 w-11 text-sm font-black",
    xl: "h-12 w-12 text-base font-black",
  }[size];

  return (
    <div
      className={clsx(
        "flex shrink-0 items-center justify-center rounded-full border-2 border-white font-extrabold shadow-xs transition-transform hover:scale-105 select-none",
        p.bg,
        sizeClasses,
        className
      )}
      title={`${name}${role ? ` (${role})` : ""}`}
    >
      <span>{initials}</span>
    </div>
  );
}

// ==========================================
// DATA MODEL - MR. BOB CREATIVE STUDIO
// ==========================================

export type CreativeTask = {
  id: string;
  visualBg: string;
  visualEmoji: string;
  pic: {
    name: string;
    role: string;
  };
  title: string;
  channel: "TikTok" | "Instagram" | "YouTube" | "Meta Ads" | "Internal";
  department: "Sosmed" | "Naskah" | "Desain" | "Marketing" | "Produksi" | "QC";
  status: "In Progress" | "On Review" | "In Queue" | "Completed";
  priority: "High" | "Mid" | "Low";
  deadline: string;
  completed?: boolean;
};

export type ChannelMilestone = {
  id: string;
  channel: string;
  handle: string;
  accountType: string;
  logoBg: string;
  logoEmoji: string;
  status: "In Progress" | "In Queue" | "On Review";
  priority: "High" | "Mid" | "Low";
  completedCount: number;
  targetCount: number;
  metricLabel: string;
  progressPercent: number;
};

const INITIAL_CREATIVE_TASKS: CreativeTask[] = [
  {
    id: "task-1",
    visualBg: "bg-rose-100 text-rose-600",
    visualEmoji: "🎬",
    pic: {
      name: "Dimas Pratama",
      role: "Video Editor & Motion",
    },
    title: "Reels: 5 Kesalahan Fatal Grammar Pemula",
    channel: "Instagram",
    department: "Sosmed",
    status: "Completed",
    priority: "High",
    deadline: "Hari ini, 15:00",
    completed: true,
  },
  {
    id: "task-2",
    visualBg: "bg-blue-100 text-blue-600",
    visualEmoji: "✍️",
    pic: {
      name: "Rina Sasmita",
      role: "Lead Scriptwriter",
    },
    title: "Naskah Video Challenge: Ngomong English Tanpa 'Eee...'",
    channel: "TikTok",
    department: "Naskah",
    status: "On Review",
    priority: "Mid",
    deadline: "Hari ini, 16:30",
    completed: false,
  },
  {
    id: "task-3",
    visualBg: "bg-purple-100 text-purple-600",
    visualEmoji: "🎨",
    pic: {
      name: "Siti Rahma",
      role: "Graphic Designer",
    },
    title: "Desain Carousel IG: Panduan Speaking Lancar 1 Bulan",
    channel: "Instagram",
    department: "Desain",
    status: "Completed",
    priority: "Low",
    deadline: "Kemarin",
    completed: true,
  },
  {
    id: "task-4",
    visualBg: "bg-amber-100 text-amber-600",
    visualEmoji: "🎙️",
    pic: {
      name: "Bayu Aji",
      role: "Creative Director",
    },
    title: "Shooting Podcast Edukasi Episode 14: Tips TOEFL 550+",
    channel: "YouTube",
    department: "Produksi",
    status: "In Progress",
    priority: "High",
    deadline: "Besok, 10:00",
    completed: false,
  },
  {
    id: "task-5",
    visualBg: "bg-emerald-100 text-emerald-600",
    visualEmoji: "🚀",
    pic: {
      name: "Andre Tan",
      role: "Growth & Broadcast",
    },
    title: "Broadcast WhatsApp Siswa Baru: Promo Batch Liburan",
    channel: "Internal",
    department: "Marketing",
    status: "In Queue",
    priority: "Mid",
    deadline: "2 hari lagi",
    completed: false,
  },
  {
    id: "task-6",
    visualBg: "bg-rose-100 text-rose-600",
    visualEmoji: "🔍",
    pic: {
      name: "Bayu Aji",
      role: "QC Lead",
    },
    title: "Review QC Drive & Subtitle Video TikTok Batch 2",
    channel: "TikTok",
    department: "QC",
    status: "On Review",
    priority: "High",
    deadline: "Hari ini, 17:00",
    completed: false,
  },
  {
    id: "task-7",
    visualBg: "bg-sky-100 text-sky-600",
    visualEmoji: "🖼️",
    pic: {
      name: "Siti Rahma",
      role: "Graphic Designer",
    },
    title: "Thumbnail YouTube Edukasi Tips Listening Section 1",
    channel: "YouTube",
    department: "Desain",
    status: "Completed",
    priority: "Low",
    deadline: "3 hari lalu",
    completed: true,
  },
  {
    id: "task-8",
    visualBg: "bg-yellow-100 text-yellow-700",
    visualEmoji: "📊",
    pic: {
      name: "Fajar Wicaksono",
      role: "Performance Analyst",
    },
    title: "Analisis Retensi 3 Detik Pertama Video Ads Liburan",
    channel: "Meta Ads",
    department: "Marketing",
    status: "In Progress",
    priority: "Mid",
    deadline: "Besok, 14:00",
    completed: false,
  },
  {
    id: "task-9",
    visualBg: "bg-indigo-100 text-indigo-600",
    visualEmoji: "📝",
    pic: {
      name: "Rina Sasmita",
      role: "Scriptwriter",
    },
    title: "Naskah Sketsa Komedi: Salah Paham Bule di Kampung Inggris",
    channel: "TikTok",
    department: "Naskah",
    status: "In Queue",
    priority: "Low",
    deadline: "3 hari lagi",
    completed: false,
  },
  {
    id: "task-10",
    visualBg: "bg-teal-100 text-teal-600",
    visualEmoji: "⚡",
    pic: {
      name: "Dimas Pratama",
      role: "Video Editor",
    },
    title: "Export & Distribusi Multichannel Shorts + Reels Batch 4",
    channel: "Instagram",
    department: "Sosmed",
    status: "In Queue",
    priority: "Mid",
    deadline: "4 hari lagi",
    completed: false,
  },
];

const INITIAL_CHANNEL_MILESTONES: ChannelMilestone[] = [
  {
    id: "ch-1",
    channel: "TikTok Official",
    handle: "@mrbobkampunginggris",
    accountType: "Kanal Organik Utama",
    logoBg: "bg-slate-900 text-white",
    logoEmoji: "🎵",
    status: "In Progress",
    priority: "High",
    completedCount: 18,
    targetCount: 25,
    metricLabel: "Video Tayang Minggu Ini",
    progressPercent: 72,
  },
  {
    id: "ch-2",
    channel: "Instagram Reels & Feed",
    handle: "@kampunginggrismrbob",
    accountType: "Branding & Community",
    logoBg: "bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white",
    logoEmoji: "📸",
    status: "In Progress",
    priority: "Mid",
    completedCount: 14,
    targetCount: 16,
    metricLabel: "Postingan Terjadwal",
    progressPercent: 88,
  },
  {
    id: "ch-3",
    channel: "YouTube Edukasi & Podcast",
    handle: "Mr. Bob English Channel",
    accountType: "Long-form & Trust Building",
    logoBg: "bg-red-600 text-white",
    logoEmoji: "▶️",
    status: "On Review",
    priority: "Low",
    completedCount: 3,
    targetCount: 4,
    metricLabel: "Episode Rilis Periode Ini",
    progressPercent: 75,
  },
];

// ==========================================
// CIRCULAR GAUGE COMPONENT (TASK DASHER GAUGE)
// ==========================================

function CircularProgressGauge({
  percent,
  title,
  subtitle,
  gradientId,
  startColor,
  endColor,
  onIncrement,
  onDecrement,
}: {
  percent: number;
  title: string;
  subtitle?: string;
  gradientId: string;
  startColor: string;
  endColor: string;
  onIncrement?: () => void;
  onDecrement?: () => void;
}) {
  const size = 190;
  const strokeWidth = 14;
  const radius = 72;
  const center = size / 2;

  // Arc 240 degrees (open speedometer style)
  const arcDegrees = 240;
  const totalLength = 2 * Math.PI * radius;
  const arcLength = (arcDegrees / 360) * totalLength;
  const strokeDashoffset = arcLength - (percent / 100) * arcLength;

  return (
    <div className="group relative flex flex-col items-center justify-between rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_35px_-10px_rgba(41,121,255,0.08)]">
      {/* Top right more button */}
      <div className="absolute right-5 top-5">
        <button
          type="button"
          className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          title="Opsi selengkapnya"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {/* Circle Gauge Graphic */}
      <div className="relative flex items-center justify-center pt-2">
        {/* Min / Max Labels positioned cleanly outside stroke bounds */}
        <span className="absolute bottom-2 left-3 text-[11px] font-black tracking-wider text-slate-400 select-none">
          0%
        </span>
        <span className="absolute bottom-2 right-3 text-[11px] font-black tracking-wider text-slate-400 select-none">
          100%
        </span>

        <svg width={size} height={size} className="overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={startColor} />
              <stop offset="100%" stopColor={endColor} />
            </linearGradient>
          </defs>

          {/* Background track arc (rotated to start at 150 deg) */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke="#edf1f7"
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={`${arcLength} ${totalLength}`}
            strokeLinecap="round"
            transform={`rotate(150 ${center} ${center})`}
          />

          {/* Active progress arc */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={`${arcLength} ${totalLength}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform={`rotate(150 ${center} ${center})`}
            className="transition-all duration-700 ease-out"
          />
        </svg>

        {/* Center Text */}
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Pencapaian
          </span>
          <div className="flex items-baseline mt-0.5">
            <span className="text-3xl font-black tracking-tight text-slate-900">
              {percent}
            </span>
            <span className="text-sm font-black text-slate-500">%</span>
          </div>
        </div>
      </div>

      {/* Bottom Title & Control */}
      <div className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900">{title}</h4>
          {subtitle && <p className="text-[11px] font-medium text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1.5">
          {onDecrement && (
            <button
              type="button"
              onClick={onDecrement}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-600 transition hover:bg-slate-200 cursor-pointer"
              title="Kurang 5%"
            >
              -
            </button>
          )}
          {onIncrement && (
            <button
              type="button"
              onClick={onIncrement}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-600 transition hover:bg-slate-200 cursor-pointer"
              title="Tambah 5%"
            >
              +
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MAIN CREATIVE DASHBOARD COMPONENT
// ==========================================

export function TaskDasherView({ isStandalone = false }: { isStandalone?: boolean }) {
  // Gauges State (Disiplin Laporan, Target KPI, To-Do Hari Ini)
  const [gaugeDiscipline, setGaugeDiscipline] = useState(92);
  const [gaugeKpi, setGaugeKpi] = useState(78);
  const [gaugeTodo, setGaugeTodo] = useState(64);

  // Tasks & Filtering State
  const [tasks, setTasks] = useState<CreativeTask[]>(INITIAL_CREATIVE_TASKS);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [departmentFilter, setDepartmentFilter] = useState<string>("All");
  const [priorityFilter, setPriorityFilter] = useState<string>("All");

  // Milestones State
  const [milestones] = useState<ChannelMilestone[]>(INITIAL_CHANNEL_MILESTONES);

  // New task modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDepartment, setNewTaskDepartment] = useState<CreativeTask["department"]>("Sosmed");
  const [newTaskChannel, setNewTaskChannel] = useState<CreativeTask["channel"]>("TikTok");
  const [newTaskPic, setNewTaskPic] = useState("Dimas Pratama");
  const [newTaskPriority, setNewTaskPriority] = useState<"High" | "Mid" | "Low">("High");

  // Mobile sidebar drawer
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Toggle task complete
  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextCompleted = !t.completed;
          const nextStatus = nextCompleted ? "Completed" : "In Progress";
          return { ...t, completed: nextCompleted, status: nextStatus };
        }
        return t;
      })
    );
    showToast("Status tugas produksi berhasil diperbarui!");
  };

  // Delete task
  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    showToast("Tugas dihapus dari antrean");
  };

  // Create new task
  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const emojiMap: Record<string, string> = {
      Sosmed: "🎬",
      Naskah: "✍️",
      Desain: "🎨",
      Marketing: "🚀",
      Produksi: "🎙️",
      QC: "🔍",
    };

    const bgMap: Record<string, string> = {
      Sosmed: "bg-rose-100 text-rose-600",
      Naskah: "bg-blue-100 text-blue-600",
      Desain: "bg-purple-100 text-purple-600",
      Marketing: "bg-emerald-100 text-emerald-600",
      Produksi: "bg-amber-100 text-amber-600",
      QC: "bg-red-100 text-red-600",
    };

    const item: CreativeTask = {
      id: `task-${Date.now()}`,
      visualBg: bgMap[newTaskDepartment] || "bg-blue-100 text-blue-600",
      visualEmoji: emojiMap[newTaskDepartment] || "✨",
      pic: {
        name: newTaskPic,
        role: `Spesialis ${newTaskDepartment}`,
      },
      title: newTaskTitle.trim(),
      channel: newTaskChannel,
      department: newTaskDepartment,
      status: "In Queue",
      priority: newTaskPriority,
      deadline: "Hari ini, 17:00",
      completed: false,
    };

    setTasks((prev) => [item, ...prev]);
    setIsModalOpen(false);
    setNewTaskTitle("");
    showToast(`Konten "${item.title}" ditambahkan ke antrean!`);
  };

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchSearch =
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.pic.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.channel.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.department.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        statusFilter === "All" ? true : t.status.toLowerCase() === statusFilter.toLowerCase();

      const matchDepartment =
        departmentFilter === "All" ? true : t.department.toLowerCase() === departmentFilter.toLowerCase();

      const matchPriority =
        priorityFilter === "All" ? true : t.priority.toLowerCase() === priorityFilter.toLowerCase();

      return matchSearch && matchStatus && matchDepartment && matchPriority;
    });
  }, [tasks, searchQuery, statusFilter, departmentFilter, priorityFilter]);

  // Priority badge helper
  const renderPriorityBadge = (priority: "High" | "Mid" | "Low") => {
    if (priority === "High") {
      return (
        <span className="inline-flex items-center rounded-full bg-[#f24e1e] px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-sm">
          High
        </span>
      );
    }
    if (priority === "Mid") {
      return (
        <span className="inline-flex items-center rounded-full bg-[#f7be4a] px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-sm">
          Mid
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-[#19ce71] px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-sm">
        Low
      </span>
    );
  };

  // Status badge helper
  const renderStatusPill = (status: CreativeTask["status"]) => {
    switch (status) {
      case "Completed":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Selesai
          </span>
        );
      case "On Review":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            <Eye className="h-3.5 w-3.5" />
            Review QC
          </span>
        );
      case "In Queue":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
            <Clock className="h-3.5 w-3.5" />
            Antrean
          </span>
        );
      case "In Progress":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <RotateCw className="h-3.5 w-3.5 animate-spin text-indigo-500" />
            Produksi
          </span>
        );
    }
  };

  return (
    <div className="relative min-h-screen bg-[#f6f8fb] text-[#19191d] font-sans antialiased">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-300">
          <Sparkles className="h-4 w-4 text-yellow-400" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Banner: Studio Status & Quick Link */}
      <div className="sticky top-0 z-50 border-b border-blue-200/60 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 px-4 py-2 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs md:text-sm">
          <div className="flex items-center gap-2 font-medium">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
              ★
            </span>
            <span>
              <strong>Creative Studio</strong> Mr. Bob Kampung Inggris • Adaptasi Style Task Dasher (Fun, Vibrant, Anti-AI Slop)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold text-yellow-200">
              <Clock className="h-3 w-3" />
              Deadline Laporan: 16:30 WIB
            </span>
            {isStandalone && (
              <Link
                href="/uji-dashboard"
                className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white transition hover:bg-white/30"
              >
                Ke Dashboard Internal →
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="flex min-h-[calc(100vh-41px)]">
        {/* ==========================================
            SIDEBAR (Creative Dasher Layout)
            ========================================== */}
        <aside
          className={clsx(
            "fixed inset-y-0 left-0 top-[41px] z-40 w-64 border-r border-[#edf0f7] bg-white transition-transform duration-300 ease-in-out md:static md:top-0 md:translate-x-0 md:min-h-full",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex h-full flex-col justify-between p-6">
            <div>
              {/* Logo Box */}
              <div className="flex items-center justify-between pb-6 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#2979ff] to-[#669dfc] text-white shadow-md shadow-blue-500/20">
                    <Layers className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black tracking-tight text-slate-900 leading-none">
                      Creative Dasher
                    </h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Mr. Bob Kampung Inggris
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 md:hidden"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Main Navigation */}
              <div className="mt-6 space-y-1">
                <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Operasional Kreatif
                </div>

                <a
                  href="#overview"
                  className="flex items-center justify-between rounded-2xl bg-[#2979ff] px-4 py-3 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition"
                >
                  <div className="flex items-center gap-3">
                    <FolderKanban className="h-4 w-4" />
                    <span>Semua Konten</span>
                  </div>
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-black">
                    {tasks.length}
                  </span>
                </a>

                <Link
                  href="/kalender"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span>Kalender Konten</span>
                  </div>
                </Link>

                <Link
                  href="/qc"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <Eye className="h-4 w-4 text-slate-400" />
                    <span>Antrean QC Drive</span>
                  </div>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f881a9] text-[11px] font-bold text-white">
                    2
                  </span>
                </Link>

                <Link
                  href="/target-kpi"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <Target className="h-4 w-4 text-slate-400" />
                    <span>Target & KPI Periode</span>
                  </div>
                </Link>

                <Link
                  href="/laporan"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <CheckCheck className="h-4 w-4 text-slate-400" />
                    <span>Laporan Harian</span>
                  </div>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f24e1e] text-[11px] font-bold text-white">
                    !
                  </span>
                </Link>
              </div>

              {/* Secondary Navigation */}
              <div className="mt-8 space-y-1">
                <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tim & Pengaturan
                </div>

                <Link
                  href="/anggota"
                  className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <Users className="h-4 w-4 text-slate-400" />
                  <span>Daftar Anggota</span>
                </Link>

                <Link
                  href="/pengaturan"
                  className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>Pengaturan Akun</span>
                </Link>
              </div>
            </div>

            {/* Profile Footer: Active Creative Director */}
            <div className="rounded-2xl border border-slate-100 bg-[#f8f9fc] p-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <PlayfulAvatar name="Bayu Aji" role="Creative Director" size="md" />
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <h5 className="truncate text-sm font-bold text-slate-900">Bayu Aji</h5>
                  <p className="truncate text-xs font-medium text-slate-500">Creative Director</p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Backdrop for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ==========================================
            MAIN CONTENT AREA
            ========================================== */}
        <main className="flex-1 min-w-0 pb-16">
          {/* Header Bar */}
          <header className="sticky top-[41px] z-30 flex h-20 items-center justify-between border-b border-[#edf0f7] bg-white/95 px-6 backdrop-blur-md">
            <div className="flex items-center gap-4 flex-1 max-w-xl">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden cursor-pointer"
              >
                <Menu className="h-6 w-6" />
              </button>

              {/* Search Bar */}
              <div className="relative w-full">
                <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari konten, naskah, PIC, atau channel..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-full border border-slate-200 bg-[#f8f9fc] py-2.5 pl-11 pr-12 text-sm text-slate-800 placeholder-slate-400 shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition focus:border-[#2979ff] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2979ff]/15"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 border border-slate-200 select-none">
                  ⌘K
                </span>
              </div>
            </div>

            {/* Right Profile & Team Stack */}
            <div className="flex items-center gap-4">
              {/* Overlapping Avatar Stack of Creative Team */}
              <div className="hidden sm:flex items-center -space-x-2">
                <PlayfulAvatar name="Bayu Aji" size="sm" />
                <PlayfulAvatar name="Rina Sasmita" size="sm" />
                <PlayfulAvatar name="Dimas Pratama" size="sm" />
                <PlayfulAvatar name="Siti Rahma" size="sm" />
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#2979ff] text-[11px] font-black text-white shadow-xs">
                  +6
                </div>
              </div>

              {/* Add Content/Task Button */}
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-2 rounded-full bg-[#2979ff] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-blue-500/25 transition hover:bg-blue-600 active:scale-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Tambah Konten</span>
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => showToast("Notifikasi: 2 video siap di-review QC, 1 laporan pending")}
                  className="relative rounded-full p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                >
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#f24e1e]" />
                </button>
              </div>
            </div>
          </header>

          {/* ==========================================
              CONTENT CONTAINER
              ========================================== */}
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
            {/* Page Heading & Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                    Dashboard Produksi Kreatif
                  </h1>
                  <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-700">
                    Sprint Aktif
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Pantau ritme produksi TikTok, Instagram, YouTube, dan capaian KPI tim Mr. Bob.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGaugeDiscipline(Math.min(100, gaugeDiscipline + 5));
                    setGaugeKpi(Math.min(100, gaugeKpi + 5));
                    setGaugeTodo(Math.min(100, gaugeTodo + 5));
                    showToast("Simulasi capaian naik +5%");
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  Simulasi +5%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGaugeDiscipline(92);
                    setGaugeKpi(78);
                    setGaugeTodo(64);
                    showToast("Metrik dikembalikan ke data awal");
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-500 shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* ==========================================
                ROW 1: 3 CIRCULAR GAUGE CARDS (REAL STUDIO METRICS)
                ========================================== */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Gauge 1: Disiplin Laporan Harian */}
              <CircularProgressGauge
                percent={gaugeDiscipline}
                title="Disiplin Laporan Harian"
                subtitle="11 dari 12 anggota tepat waktu"
                gradientId="pinkGauge"
                startColor="#f881a9"
                endColor="#f24e1e"
                onIncrement={() => setGaugeDiscipline(Math.min(100, gaugeDiscipline + 5))}
                onDecrement={() => setGaugeDiscipline(Math.max(0, gaugeDiscipline - 5))}
              />

              {/* Gauge 2: Capaian Target KPI Periode */}
              <CircularProgressGauge
                percent={gaugeKpi}
                title="Target KPI Periode Ini"
                subtitle="142 / 180 output terselesaikan"
                gradientId="blueGauge"
                startColor="#2979ff"
                endColor="#669dfc"
                onIncrement={() => setGaugeKpi(Math.min(100, gaugeKpi + 5))}
                onDecrement={() => setGaugeKpi(Math.max(0, gaugeKpi - 5))}
              />

              {/* Gauge 3: To-Do & Task Hari Ini */}
              <CircularProgressGauge
                percent={gaugeTodo}
                title="To-Do Tuntas Hari Ini"
                subtitle="16 dari 25 tugas beres"
                gradientId="greenGauge"
                startColor="#f7be4a"
                endColor="#19ce71"
                onIncrement={() => setGaugeTodo(Math.min(100, gaugeTodo + 5))}
                onDecrement={() => setGaugeTodo(Math.max(0, gaugeTodo - 5))}
              />
            </div>

            {/* ==========================================
                ROW 2: 2-COLUMN BENTO GRID
                (Department Output Progress & Priority Tasks)
                ========================================== */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Bento: Output per Departemen (Pills) */}
              <div className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)]">
                <div className="flex items-center justify-between pb-4">
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-slate-900">
                      Progres Output per Divisi
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      Realisasi vs kuota mingguan divisi kreatif
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4 pt-2">
                  {/* Pill 1 - Sosmed (Video Reels & TikTok) */}
                  <div className="relative overflow-hidden rounded-2xl bg-blue-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-blue-500/15 transition-all duration-700"
                      style={{ width: "84%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Dimas Pratama" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Video Reels & TikTok
                          </h4>
                          <span className="text-xs font-semibold text-blue-600">
                            Divisi Sosmed • 21 / 25 Video
                          </span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#2979ff]">84%</span>
                    </div>
                  </div>

                  {/* Pill 2 - Naskah & Ide Cerita */}
                  <div className="relative overflow-hidden rounded-2xl bg-pink-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-pink-500/15 transition-all duration-700"
                      style={{ width: "92%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Rina Sasmita" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Naskah & Hook Edukasi
                          </h4>
                          <span className="text-xs font-semibold text-pink-600">
                            Divisi Naskah • 28 / 30 Konsep
                          </span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#f881a9]">92%</span>
                    </div>
                  </div>

                  {/* Pill 3 - Visual Desain & Thumbnail */}
                  <div className="relative overflow-hidden rounded-2xl bg-amber-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-500/15 transition-all duration-700"
                      style={{ width: "65%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Siti Rahma" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Desain Visual & Feed IG
                          </h4>
                          <span className="text-xs font-semibold text-amber-700">
                            Divisi Desain • 26 / 40 Aset
                          </span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#f7be4a]">65%</span>
                    </div>
                  </div>

                  {/* Pill 4 - Marketing & Broadcast */}
                  <div className="relative overflow-hidden rounded-2xl bg-emerald-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-emerald-500/15 transition-all duration-700"
                      style={{ width: "78%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Fajar Wicaksono" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Campaign Ads & Promosi
                          </h4>
                          <span className="text-xs font-semibold text-emerald-700">
                            Divisi Marketing • CTR 2.8%
                          </span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#19ce71]">78%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Bento: Priority Tasks Stream */}
              <div className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)]">
                <div className="flex items-center justify-between pb-4">
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-slate-900">
                      Tugas Prioritas & Antrean QC
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      Aktivitas yang butuh eksekusi dan validasi segera
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3.5 pt-2">
                  {/* Task 1 */}
                  <div className="rounded-2xl border border-slate-100 p-4 transition hover:border-rose-200 hover:shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-[#f24e1e]">
                          <Video className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Editing Final Reel Batch Promo Liburan
                          </h4>
                          <span className="text-xs text-slate-400">Instagram • Dimas Pratama</span>
                        </div>
                      </div>
                      {renderPriorityBadge("High")}
                    </div>
                    {/* Horizontal Bar */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#f24e1e]" style={{ width: "85%" }} />
                      </div>
                      <span className="text-xs font-bold text-[#f24e1e]">85%</span>
                    </div>
                  </div>

                  {/* Task 2 */}
                  <div className="rounded-2xl border border-slate-100 p-4 transition hover:border-amber-200 hover:shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#f7be4a]">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Review QC Naskah Video Pronunciation
                          </h4>
                          <span className="text-xs text-slate-400">TikTok • Rina Sasmita</span>
                        </div>
                      </div>
                      {renderPriorityBadge("Mid")}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#f7be4a]" style={{ width: "95%" }} />
                      </div>
                      <span className="text-xs font-bold text-[#f7be4a]">95%</span>
                    </div>
                  </div>

                  {/* Task 3 */}
                  <div className="rounded-2xl border border-slate-100 p-4 transition hover:border-blue-200 hover:shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2979ff]">
                          <Target className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            Validasi Lead & Budget Ads FB/IG Weekend
                          </h4>
                          <span className="text-xs text-slate-400">Meta Ads • Fajar Wicaksono</span>
                        </div>
                      </div>
                      {renderPriorityBadge("High")}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#2979ff]" style={{ width: "45%" }} />
                      </div>
                      <span className="text-xs font-bold text-[#2979ff]">45%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ==========================================
                ROW 3: PROJECTS DATA TABLE (REAL CONTENT PIPELINE)
                ========================================== */}
            <div className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)]">
              {/* Table Controls Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-black tracking-tight text-slate-900">
                      Pipeline Konten & Tugas Produksi
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
                      {filteredTasks.length} dari {tasks.length} item
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Daftar progres pembuatan konten, penanggung jawab, dan level prioritas
                  </p>
                </div>

                {/* Status Filter Tabs */}
                <div className="flex flex-wrap items-center gap-2">
                  {["All", "In Progress", "On Review", "In Queue", "Completed"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={clsx(
                        "rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer",
                        statusFilter === st
                          ? "bg-[#2979ff] text-white shadow-sm shadow-blue-500/25"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      {st === "All"
                        ? "Semua"
                        : st === "In Progress"
                        ? "Produksi"
                        : st === "On Review"
                        ? "Review QC"
                        : st === "In Queue"
                        ? "Antrean"
                        : "Selesai"}
                    </button>
                  ))}

                  {/* Department Filter */}
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="All">Semua Divisi</option>
                    <option value="Sosmed">Sosmed</option>
                    <option value="Naskah">Naskah</option>
                    <option value="Desain">Desain</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Produksi">Produksi</option>
                    <option value="QC">QC</option>
                  </select>

                  {/* Priority Select */}
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="All">Semua Prioritas</option>
                    <option value="High">High</option>
                    <option value="Mid">Mid</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              {/* Table View */}
              <div className="overflow-x-auto pt-4">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-black uppercase tracking-wider text-slate-400">
                      <th className="pb-3 pl-3 w-10">Beres</th>
                      <th className="pb-3 px-3 w-16">Format</th>
                      <th className="pb-3 px-4">Penanggung Jawab (PIC)</th>
                      <th className="pb-3 px-4">Judul Konten & Kanal</th>
                      <th className="pb-3 px-3">Status</th>
                      <th className="pb-3 px-3">Prioritas</th>
                      <th className="pb-3 px-4">Target Deadline</th>
                      <th className="pb-3 pr-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTasks.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-sm text-slate-400">
                          Tidak ada tugas konten yang cocok dengan filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      filteredTasks.map((t) => (
                        <tr
                          key={t.id}
                          className="group transition-colors hover:bg-blue-50/30"
                        >
                          {/* Checkbox */}
                          <td className="py-4 pl-3">
                            <input
                              type="checkbox"
                              checked={t.completed || false}
                              onChange={() => handleToggleTask(t.id)}
                              className="h-4 w-4 rounded-md border-slate-300 text-[#2979ff] focus:ring-[#2979ff] cursor-pointer"
                            />
                          </td>

                          {/* Visual Format Icon */}
                          <td className="py-4 px-3">
                            <div
                              className={clsx(
                                "flex h-9 w-9 items-center justify-center rounded-xl text-base shadow-xs select-none",
                                t.visualBg
                              )}
                            >
                              {t.visualEmoji}
                            </div>
                          </td>

                          {/* PIC info */}
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <PlayfulAvatar name={t.pic.name} role={t.pic.role} size="md" />
                              <div>
                                <span className="block font-bold text-slate-900 whitespace-nowrap">
                                  {t.pic.name}
                                </span>
                                <span className="block text-[11px] text-slate-400 font-medium whitespace-nowrap">
                                  {t.pic.role}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Title & Channel badge */}
                          <td className="py-4 px-4 min-w-[240px]">
                            <div>
                              <span
                                className={clsx(
                                  "font-bold text-slate-800 transition block",
                                  t.completed && "line-through text-slate-400"
                                )}
                              >
                                {t.title}
                              </span>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="rounded-md bg-slate-100 px-1.5 py-0.2 text-[10px] font-bold text-slate-600">
                                  {t.channel}
                                </span>
                                <span className="text-xs font-semibold text-slate-400">
                                  Divisi {t.department}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-4 px-3 whitespace-nowrap">{renderStatusPill(t.status)}</td>

                          {/* Priority */}
                          <td className="py-4 px-3 whitespace-nowrap">{renderPriorityBadge(t.priority)}</td>

                          {/* Deadline */}
                          <td className="py-4 px-4 text-xs font-semibold text-slate-600 whitespace-nowrap">
                            {t.deadline}
                          </td>

                          {/* Actions */}
                          <td className="py-4 pr-3 text-right">
                            <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100 transition">
                              <button
                                type="button"
                                onClick={() => handleToggleTask(t.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer transition"
                                title="Tandai selesai"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(t.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer transition"
                                title="Hapus tugas"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ==========================================
                ROW 4: KANAL MILESTONE CARDS (MR. BOB CHANNELS)
                ========================================== */}
            <div>
              <div className="flex items-center justify-between pb-4">
                <div>
                  <h3 className="text-xl font-black tracking-tight text-slate-900">
                    Pilar & Distribusi Kanal Media
                  </h3>
                  <p className="text-xs text-slate-500">
                    Target mingguan publikasi konten di masing-masing platform Mr. Bob
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)] transition hover:-translate-y-1 hover:shadow-md"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={clsx(
                            "flex h-11 w-11 items-center justify-center rounded-2xl text-xl shadow-xs select-none",
                            m.logoBg
                          )}
                        >
                          {m.logoEmoji}
                        </div>
                        <div>
                          <h4 className="text-base font-black text-slate-900">{m.channel}</h4>
                          <span className="text-xs font-semibold text-slate-400">
                            {m.handle}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Status & Priority Row */}
                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-1.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-xs">
                          {m.status === "In Progress" && (
                            <RotateCw className="h-3 w-3 animate-spin text-blue-600" />
                          )}
                          {m.status === "In Queue" && (
                            <Clock className="h-3 w-3 text-amber-600" />
                          )}
                          {m.status === "On Review" && (
                            <Eye className="h-3 w-3 text-purple-600" />
                          )}
                        </span>
                        <span className="text-xs font-bold text-slate-700">{m.accountType}</span>
                      </div>
                      {renderPriorityBadge(m.priority)}
                    </div>

                    {/* Milestones count */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>{m.metricLabel}:</span>
                        <span>
                          {m.completedCount} / {m.targetCount}
                        </span>
                      </div>

                      {/* Progress bar */}
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-2.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={clsx(
                              "h-full rounded-full transition-all duration-700",
                              m.progressPercent > 80
                                ? "bg-[#19ce71]"
                                : m.progressPercent > 50
                                ? "bg-[#2979ff]"
                                : "bg-[#f7be4a]"
                            )}
                            style={{ width: `${m.progressPercent}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-900">
                          {m.progressPercent}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="mt-12 border-t border-slate-200/80 pt-6 pb-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
              <p>© {new Date().getFullYear()} Creative Studio Mr. Bob Kampung Inggris • Adaptasi Style Task Dasher</p>
              <div className="flex items-center gap-4">
                <span>Playful Soft-Bento Design</span>
                <span>•</span>
                <span>Bebas Template AI Slop</span>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* ==========================================
          MODAL: ADD NEW CREATIVE TASK
          ========================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-black text-slate-900">Tambah Konten Baru</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Judul Konten / Topik Video
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Video TikTok: Cara Order Makanan English..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-[#2979ff] focus:outline-none focus:ring-2 focus:ring-[#2979ff]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Divisi
                  </label>
                  <select
                    value={newTaskDepartment}
                    onChange={(e) =>
                      setNewTaskDepartment(e.target.value as CreativeTask["department"])
                    }
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="Sosmed">Sosmed (Video)</option>
                    <option value="Naskah">Naskah</option>
                    <option value="Desain">Desain Visual</option>
                    <option value="Marketing">Marketing / Ads</option>
                    <option value="Produksi">Produksi / Shooting</option>
                    <option value="QC">QC Review</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Kanal Target
                  </label>
                  <select
                    value={newTaskChannel}
                    onChange={(e) => setNewTaskChannel(e.target.value as CreativeTask["channel"])}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="TikTok">TikTok</option>
                    <option value="Instagram">Instagram Reels</option>
                    <option value="YouTube">YouTube</option>
                    <option value="Meta Ads">Meta Ads</option>
                    <option value="Internal">Internal Broadcast</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Prioritas
                  </label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as "High" | "Mid" | "Low")}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="High">High (Mendesak / Hari Ini)</option>
                    <option value="Mid">Mid (Reguler)</option>
                    <option value="Low">Low (Fleksibel)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    PIC (Penanggung Jawab)
                  </label>
                  <select
                    value={newTaskPic}
                    onChange={(e) => setNewTaskPic(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="Dimas Pratama">Dimas Pratama (Editor)</option>
                    <option value="Rina Sasmita">Rina Sasmita (Script)</option>
                    <option value="Siti Rahma">Siti Rahma (Designer)</option>
                    <option value="Bayu Aji">Bayu Aji (Director/QC)</option>
                    <option value="Fajar Wicaksono">Fajar W. (Ads)</option>
                    <option value="Andre Tan">Andre Tan (Growth)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#2979ff] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-blue-500/20 hover:bg-blue-600 cursor-pointer"
                >
                  Simpan Konten
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
