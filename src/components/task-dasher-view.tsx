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
  SlidersHorizontal,
  X,
  ExternalLink,
  ChevronDown,
  Sparkles,
  Calendar,
  MessageSquare,
  Building2,
  FolderKanban,
  Settings,
  HelpCircle,
  Menu,
  ShieldCheck,
  ArrowUpRight,
  TrendingUp,
  Share2,
} from "lucide-react";

// ==========================================
// PLAYFUL AVATAR COMPONENT (CSP-SAFE & FUN)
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
// DATA TYPES & PRESETS
// ==========================================

export type TaskItem = {
  id: string;
  visualBg: string;
  visualEmoji: string;
  designer: {
    name: string;
    role: string;
  };
  task: string;
  category: string;
  status: "Completed" | "On Review" | "In Queue" | "In Progress";
  priority: "High" | "Mid" | "Low";
  lastUpdated: string;
  completed?: boolean;
};

export type MilestoneItem = {
  id: string;
  client: string;
  location: string;
  logoBg: string;
  logoEmoji: string;
  status: "In Progress" | "In Queue" | "On Review";
  priority: "High" | "Mid" | "Low";
  completedMilestones: number;
  totalMilestones: number;
  progressPercent: number;
};

const INITIAL_TASK_DASHER_TASKS: TaskItem[] = [
  {
    id: "td-1",
    visualBg: "bg-blue-100 text-blue-600",
    visualEmoji: "📊",
    designer: {
      name: "John Doe",
      role: "Lead Strategist",
    },
    task: "Market Research",
    category: "Advertising",
    status: "Completed",
    priority: "High",
    lastUpdated: "2 hours ago",
    completed: true,
  },
  {
    id: "td-2",
    visualBg: "bg-purple-100 text-purple-600",
    visualEmoji: "✉️",
    designer: {
      name: "Sarah Johnson",
      role: "Growth Specialist",
    },
    task: "Email Marketing",
    category: "Advertising",
    status: "On Review",
    priority: "Mid",
    lastUpdated: "5 hours ago",
    completed: false,
  },
  {
    id: "td-3",
    visualBg: "bg-rose-100 text-rose-600",
    visualEmoji: "🎨",
    designer: {
      name: "Jessica Doe",
      role: "Product Designer",
    },
    task: "Design Review",
    category: "Branding",
    status: "In Queue",
    priority: "Low",
    lastUpdated: "1 day ago",
    completed: false,
  },
  {
    id: "td-4",
    visualBg: "bg-amber-100 text-amber-600",
    visualEmoji: "🔍",
    designer: {
      name: "Mike Bay",
      role: "UX Researcher",
    },
    task: "UX Analysis",
    category: "Research",
    status: "In Progress",
    priority: "High",
    lastUpdated: "2 days ago",
    completed: false,
  },
  {
    id: "td-5",
    visualBg: "bg-emerald-100 text-emerald-600",
    visualEmoji: "🚀",
    designer: {
      name: "Em Davis",
      role: "Workshop Facilitator",
    },
    task: "Training Workshop",
    category: "Enablement",
    status: "In Queue",
    priority: "Low",
    lastUpdated: "4 days ago",
    completed: false,
  },
  {
    id: "td-6",
    visualBg: "bg-indigo-100 text-indigo-600",
    visualEmoji: "✨",
    designer: {
      name: "Daniel Mil",
      role: "Brand Architect",
    },
    task: "Brand Identity",
    category: "Branding",
    status: "On Review",
    priority: "Mid",
    lastUpdated: "3 days ago",
    completed: false,
  },
  {
    id: "td-7",
    visualBg: "bg-teal-100 text-teal-600",
    visualEmoji: "📑",
    designer: {
      name: "Oly Sim",
      role: "Vendor Specialist",
    },
    task: "Vendor Evaluation",
    category: "Management",
    status: "Completed",
    priority: "Low",
    lastUpdated: "5 days ago",
    completed: true,
  },
  {
    id: "td-8",
    visualBg: "bg-sky-100 text-sky-600",
    visualEmoji: "📝",
    designer: {
      name: "Liam Anderson",
      role: "Copywriter",
    },
    task: "Content Strategy",
    category: "Branding",
    status: "In Progress",
    priority: "High",
    lastUpdated: "4 days ago",
    completed: false,
  },
  {
    id: "td-9",
    visualBg: "bg-yellow-100 text-yellow-700",
    visualEmoji: "👥",
    designer: {
      name: "David Smith",
      role: "Customer Insights",
    },
    task: "Customer Research",
    category: "Targeting",
    status: "On Review",
    priority: "Mid",
    lastUpdated: "8 days ago",
    completed: false,
  },
  {
    id: "td-10",
    visualBg: "bg-pink-100 text-pink-600",
    visualEmoji: "💎",
    designer: {
      name: "Jane Doe",
      role: "UX/UI Designer",
    },
    task: "Logo Design",
    category: "Branding",
    status: "In Queue",
    priority: "Low",
    lastUpdated: "8 days ago",
    completed: false,
  },
];

const MR_BOB_CREATIVE_TASKS: TaskItem[] = [
  {
    id: "bob-1",
    visualBg: "bg-rose-100 text-rose-600",
    visualEmoji: "🎬",
    designer: {
      name: "Bayu Aji",
      role: "Creative Director",
    },
    task: "Produksi Reels Edukasi Kampung Inggris",
    category: "Sosmed",
    status: "In Progress",
    priority: "High",
    lastUpdated: "1 jam lalu",
    completed: false,
  },
  {
    id: "bob-2",
    visualBg: "bg-blue-100 text-blue-600",
    visualEmoji: "✍️",
    designer: {
      name: "Rina Sasmita",
      role: "Script Writer",
    },
    task: "Naskah Video Edukasi Pronunciation",
    category: "Edukasi",
    status: "Completed",
    priority: "Mid",
    lastUpdated: "3 jam lalu",
    completed: true,
  },
  {
    id: "bob-3",
    visualBg: "bg-amber-100 text-amber-600",
    visualEmoji: "⚡",
    designer: {
      name: "Dimas Pratama",
      role: "Motion Editor",
    },
    task: "Editing Hook TikTok Promo Batch Liburan",
    category: "Marketing",
    status: "On Review",
    priority: "High",
    lastUpdated: "4 jam lalu",
    completed: false,
  },
  {
    id: "bob-4",
    visualBg: "bg-purple-100 text-purple-600",
    visualEmoji: "📸",
    designer: {
      name: "Siti Rahma",
      role: "Graphic Designer",
    },
    task: "Thumbnail & Carousel Instagram Tips TOEFL",
    category: "Sosmed",
    status: "Completed",
    priority: "Low",
    lastUpdated: "Kemarin",
    completed: true,
  },
  {
    id: "bob-5",
    visualBg: "bg-emerald-100 text-emerald-600",
    visualEmoji: "📊",
    designer: {
      name: "Fajar Wicaksono",
      role: "Performance Analyst",
    },
    task: "Evaluasi Retensi & CTR Video Ads FB/IG",
    category: "Analytics",
    status: "In Queue",
    priority: "Mid",
    lastUpdated: "2 hari lalu",
    completed: false,
  },
];

const INITIAL_MILESTONES: MilestoneItem[] = [
  {
    id: "m-1",
    client: "Apple",
    location: "Apple Park, CA",
    logoBg: "bg-slate-900 text-white",
    logoEmoji: "🍏",
    status: "In Progress",
    priority: "Mid",
    completedMilestones: 5,
    totalMilestones: 8,
    progressPercent: 57,
  },
  {
    id: "m-2",
    client: "Google",
    location: "Mountain View, CA",
    logoBg: "bg-white text-blue-600 border border-slate-200 shadow-xs",
    logoEmoji: "🌐",
    status: "In Queue",
    priority: "Low",
    completedMilestones: 6,
    totalMilestones: 7,
    progressPercent: 91,
  },
  {
    id: "m-3",
    client: "Microsoft",
    location: "Redmond, WA",
    logoBg: "bg-[#0082f3] text-white",
    logoEmoji: "💻",
    status: "On Review",
    priority: "High",
    completedMilestones: 4,
    totalMilestones: 9,
    progressPercent: 42,
  },
];

// ==========================================
// CIRCULAR GAUGE COMPONENT (POLISHED)
// ==========================================

function CircularProgressGauge({
  percent,
  title,
  gradientId,
  startColor,
  endColor,
  onIncrement,
  onDecrement,
}: {
  percent: number;
  title: string;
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

  // Arc length: 240 degrees (open speedometer style)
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
          className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          title="More options"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {/* Circle Gauge Graphic */}
      <div className="relative flex items-center justify-center pt-2">
        {/* Min / Max Labels positioned outside stroke bounds */}
        <span className="absolute bottom-2 left-3 text-[11px] font-black tracking-wider text-slate-400">
          0%
        </span>
        <span className="absolute bottom-2 right-3 text-[11px] font-black tracking-wider text-slate-400">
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
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Progress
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
        <h4 className="text-base font-bold text-slate-800">{title}</h4>
        <div className="flex items-center gap-1.5">
          {onDecrement && (
            <button
              type="button"
              onClick={onDecrement}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-600 transition hover:bg-slate-200"
              title="Kurang 5%"
            >
              -
            </button>
          )}
          {onIncrement && (
            <button
              type="button"
              onClick={onIncrement}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-600 transition hover:bg-slate-200"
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
// MAIN TASK DASHER DASHBOARD COMPONENT
// ==========================================

export function TaskDasherView({ isStandalone = false }: { isStandalone?: boolean }) {
  // Preset switcher
  const [datasetMode, setDatasetMode] = useState<"taskdasher" | "mrbob">("taskdasher");

  // Gauge values state for playful interactivity
  const [gauge1, setGauge1] = useState(38);
  const [gauge2, setGauge2] = useState(74);
  const [gauge3, setGauge3] = useState(56);

  // Tasks state
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASK_DASHER_TASKS);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [priorityFilter, setPriorityFilter] = useState<string>("All");

  // Milestones state
  const [milestones, setMilestones] = useState<MilestoneItem[]>(INITIAL_MILESTONES);

  // New task modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskCategory, setNewTaskCategory] = useState("Advertising");
  const [newTaskDesigner, setNewTaskDesigner] = useState("Jane Doe");
  const [newTaskPriority, setNewTaskPriority] = useState<"High" | "Mid" | "Low">("Mid");

  // Mobile sidebar drawer
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Switch datasets
  const handleDatasetToggle = (mode: "taskdasher" | "mrbob") => {
    setDatasetMode(mode);
    if (mode === "taskdasher") {
      setTasks(INITIAL_TASK_DASHER_TASKS);
      setGauge1(38);
      setGauge2(74);
      setGauge3(56);
      showToast("Beralih ke referensi Task Dasher (Webflow replica)");
    } else {
      setTasks(MR_BOB_CREATIVE_TASKS);
      setGauge1(65);
      setGauge2(88);
      setGauge3(45);
      showToast("Beralih ke data produksi tim Mr. Bob Kampung Inggris");
    }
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
    showToast("Status task diperbarui!");
  };

  // Delete task
  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    showToast("Task berhasil dihapus");
  };

  // Add task
  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const item: TaskItem = {
      id: `task-${Date.now()}`,
      visualBg: "bg-blue-100 text-blue-600",
      visualEmoji: "✨",
      designer: {
        name: newTaskDesigner,
        role: "Team Contributor",
      },
      task: newTaskTitle.trim(),
      category: newTaskCategory,
      status: "In Queue",
      priority: newTaskPriority,
      lastUpdated: "Baru saja",
      completed: false,
    };

    setTasks((prev) => [item, ...prev]);
    setIsModalOpen(false);
    setNewTaskTitle("");
    showToast(`Task "${item.task}" berhasil ditambahkan!`);
  };

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchSearch =
        t.task.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.designer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        statusFilter === "All" ? true : t.status.toLowerCase() === statusFilter.toLowerCase();

      const matchPriority =
        priorityFilter === "All" ? true : t.priority.toLowerCase() === priorityFilter.toLowerCase();

      return matchSearch && matchStatus && matchPriority;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter]);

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
  const renderStatusPill = (status: TaskItem["status"]) => {
    switch (status) {
      case "Completed":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Completed
          </span>
        );
      case "On Review":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            <Eye className="h-3.5 w-3.5" />
            On Review
          </span>
        );
      case "In Queue":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
            <Clock className="h-3.5 w-3.5" />
            In Queue
          </span>
        );
      case "In Progress":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <RotateCw className="h-3.5 w-3.5 animate-spin text-indigo-500" />
            In Progress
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

      {/* Top Banner for Showcase & Mode Switcher */}
      <div className="sticky top-0 z-50 border-b border-blue-200/60 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 px-4 py-2 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs md:text-sm">
          <div className="flex items-center gap-2 font-medium">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
              ★
            </span>
            <span>
              <strong>Style Replica</strong>: Task Dasher Webflow Template • Fun, Colorful & Anti-AI Slop
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-white/80 sm:inline">Pilihan Dataset:</span>
            <div className="flex rounded-full bg-black/25 p-0.5 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => handleDatasetToggle("taskdasher")}
                className={clsx(
                  "rounded-full px-3 py-1 text-xs font-bold transition",
                  datasetMode === "taskdasher"
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-white/80 hover:text-white"
                )}
              >
                Task Dasher Original
              </button>
              <button
                type="button"
                onClick={() => handleDatasetToggle("mrbob")}
                className={clsx(
                  "rounded-full px-3 py-1 text-xs font-bold transition",
                  datasetMode === "mrbob"
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-white/80 hover:text-white"
                )}
              >
                Tim Mr. Bob Creative
              </button>
            </div>
            {isStandalone && (
              <Link
                href="/uji-dashboard"
                className="ml-2 hidden rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white transition hover:bg-white/30 sm:inline"
              >
                Ke Dashboard Internal →
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="flex min-h-[calc(100vh-41px)]">
        {/* ==========================================
            SIDEBAR (Task Dasher Layout)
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
                    <h2 className="text-lg font-black tracking-tight text-slate-900">
                      Task Dasher
                    </h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Creative Workspace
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
                  Main Menu
                </div>

                <a
                  href="#tasks"
                  className="flex items-center justify-between rounded-2xl bg-[#2979ff] px-4 py-3 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition"
                >
                  <div className="flex items-center gap-3">
                    <FolderKanban className="h-4 w-4" />
                    <span>All Tasks</span>
                  </div>
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-black">
                    {tasks.length}
                  </span>
                </a>

                <a
                  href="#timeline"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span>Timeline</span>
                  </div>
                </a>

                <a
                  href="#messages"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <MessageSquare className="h-4 w-4 text-slate-400" />
                    <span>Messages</span>
                  </div>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f881a9] text-[11px] font-bold text-white">
                    3
                  </span>
                </a>

                <a
                  href="#projects"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <Briefcase className="h-4 w-4 text-slate-400" />
                    <span>Projects</span>
                  </div>
                </a>

                <a
                  href="#notifications"
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <Bell className="h-4 w-4 text-slate-400" />
                    <span>Notifications</span>
                  </div>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f24e1e] text-[11px] font-bold text-white">
                    8
                  </span>
                </a>
              </div>

              {/* Secondary Navigation */}
              <div className="mt-8 space-y-1">
                <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Settings & Help
                </div>

                <a
                  href="#settings"
                  className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>Settings</span>
                </a>

                <a
                  href="#help"
                  className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <HelpCircle className="h-4 w-4 text-slate-400" />
                  <span>Help Center</span>
                </a>
              </div>
            </div>

            {/* Profile Footer */}
            <div className="rounded-2xl border border-slate-100 bg-[#f8f9fc] p-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <PlayfulAvatar name="Jane Doe" role="UX/UI Designer" size="md" />
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <h5 className="truncate text-sm font-bold text-slate-900">Jane Doe</h5>
                  <p className="truncate text-xs font-medium text-slate-500">UX/UI Designer</p>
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
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              >
                <Menu className="h-6 w-6" />
              </button>

              {/* Search Bar */}
              <div className="relative w-full">
                <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari task, designer, atau kategori..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-full border border-slate-200 bg-[#f8f9fc] py-2.5 pl-11 pr-12 text-sm text-slate-800 placeholder-slate-400 shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition focus:border-[#2979ff] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2979ff]/15"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 border border-slate-200">
                  ⌘K
                </span>
              </div>
            </div>

            {/* Right Profile & Team Stack */}
            <div className="flex items-center gap-4">
              {/* Overlapping Avatar Stack with Playful SVG Initials */}
              <div className="hidden sm:flex items-center -space-x-2">
                <PlayfulAvatar name="John Doe" size="sm" />
                <PlayfulAvatar name="Sarah Johnson" size="sm" />
                <PlayfulAvatar name="Jessica Doe" size="sm" />
                <PlayfulAvatar name="Mike Bay" size="sm" />
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#2979ff] text-[11px] font-black text-white shadow-xs">
                  +8
                </div>
              </div>

              {/* Add Task Button */}
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-2 rounded-full bg-[#2979ff] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-blue-500/25 transition hover:bg-blue-600 active:scale-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">New Task</span>
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => showToast("8 notifikasi baru: 3 tugas selesai, 5 dalam review")}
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
            {/* Page Heading & Mini Subtitle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                    Dashboard Overview
                  </h1>
                  <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-bold text-blue-700">
                    Live
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Monitoring aktivitas sprint, progress departemen, dan milestone eksternal.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGauge1(Math.min(100, gauge1 + 5));
                    setGauge2(Math.min(100, gauge2 + 5));
                    setGauge3(Math.min(100, gauge3 + 5));
                    showToast("Simulasi progress bertambah +5%");
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  Simulasi Naik +5%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGauge1(38);
                    setGauge2(74);
                    setGauge3(56);
                    showToast("Progress dikembalikan ke default");
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-500 shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* ==========================================
                ROW 1: 3 CIRCULAR GAUGE CARDS (HERO)
                ========================================== */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <CircularProgressGauge
                percent={gauge1}
                title={datasetMode === "taskdasher" ? "UX/UI Research" : "Riset Script & Hook"}
                gradientId="pinkGradient"
                startColor="#f881a9"
                endColor="#f24e1e"
                onIncrement={() => setGauge1(Math.min(100, gauge1 + 5))}
                onDecrement={() => setGauge1(Math.max(0, gauge1 - 5))}
              />

              <CircularProgressGauge
                percent={gauge2}
                title={datasetMode === "taskdasher" ? "Brand Identity" : "Produksi Reels Edukasi"}
                gradientId="blueGradient"
                startColor="#2979ff"
                endColor="#669dfc"
                onIncrement={() => setGauge2(Math.min(100, gauge2 + 5))}
                onDecrement={() => setGauge2(Math.max(0, gauge2 - 5))}
              />

              <CircularProgressGauge
                percent={gauge3}
                title={datasetMode === "taskdasher" ? "Logo Design" : "Design Visual Sosmed"}
                gradientId="yellowGradient"
                startColor="#f7be4a"
                endColor="#19ce71"
                onIncrement={() => setGauge3(Math.min(100, gauge3 + 5))}
                onDecrement={() => setGauge3(Math.max(0, gauge3 - 5))}
              />
            </div>

            {/* ==========================================
                ROW 2: 2-COLUMN BENTO GRID
                (Category Progress Pills & Priority Tasks)
                ========================================== */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Bento: Category Progress (Rounded Pill Bars) */}
              <div className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)]">
                <div className="flex items-center justify-between pb-4">
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-slate-900">
                      Category Progress
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      Persentase penyelesaian per departemen
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4 pt-2">
                  {/* Item 1 - Blue */}
                  <div className="relative overflow-hidden rounded-2xl bg-blue-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-blue-500/15 transition-all duration-700"
                      style={{ width: "68%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="John Doe" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Market Research" : "Riset Konten TikTok"}
                          </h4>
                          <span className="text-xs font-semibold text-blue-600">Advertising</span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#2979ff]">68%</span>
                    </div>
                  </div>

                  {/* Item 2 - Pink */}
                  <div className="relative overflow-hidden rounded-2xl bg-pink-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-pink-500/15 transition-all duration-700"
                      style={{ width: "91%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Sarah Johnson" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Content Strategy" : "Strategi Batch Liburan"}
                          </h4>
                          <span className="text-xs font-semibold text-pink-600">Branding</span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#f881a9]">91%</span>
                    </div>
                  </div>

                  {/* Item 3 - Yellow */}
                  <div className="relative overflow-hidden rounded-2xl bg-amber-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-500/15 transition-all duration-700"
                      style={{ width: "42%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Mike Bay" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Vendor Evaluation" : "Review Alat Produksi"}
                          </h4>
                          <span className="text-xs font-semibold text-amber-700">Management</span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#f7be4a]">42%</span>
                    </div>
                  </div>

                  {/* Item 4 - Mint */}
                  <div className="relative overflow-hidden rounded-2xl bg-emerald-50/70 p-4 transition-all hover:shadow-md">
                    <div
                      className="absolute inset-y-0 left-0 bg-emerald-500/15 transition-all duration-700"
                      style={{ width: "85%" }}
                    />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PlayfulAvatar name="Jessica Doe" size="md" />
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Motion Design" : "Animasi & Graphic Kit"}
                          </h4>
                          <span className="text-xs font-semibold text-emerald-700">Creative</span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-[#19ce71]">85%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Bento: Priority Tasks Stream */}
              <div className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)]">
                <div className="flex items-center justify-between pb-4">
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-slate-900">
                      Priority Tasks
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      Tugas aktif yang memerlukan perhatian segera
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3.5 pt-2">
                  {/* Task 1 */}
                  <div className="rounded-2xl border border-slate-100 p-4 transition hover:border-blue-200 hover:shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2979ff]">
                          <Mail className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Email Marketing" : "Broadcast WhatsApp Siswa Baru"}
                          </h4>
                          <span className="text-xs text-slate-400">Advertising</span>
                        </div>
                      </div>
                      {renderPriorityBadge("Mid")}
                    </div>
                    {/* Horizontal Bar */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#2979ff]" style={{ width: "68%" }} />
                      </div>
                      <span className="text-xs font-bold text-[#2979ff]">68%</span>
                    </div>
                  </div>

                  {/* Task 2 */}
                  <div className="rounded-2xl border border-slate-100 p-4 transition hover:border-emerald-200 hover:shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#19ce71]">
                          <LayoutGrid className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Design Review" : "QC Desain Poster Cabang"}
                          </h4>
                          <span className="text-xs text-slate-400">Branding</span>
                        </div>
                      </div>
                      {renderPriorityBadge("Low")}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#19ce71]" style={{ width: "91%" }} />
                      </div>
                      <span className="text-xs font-bold text-[#19ce71]">91%</span>
                    </div>
                  </div>

                  {/* Task 3 */}
                  <div className="rounded-2xl border border-slate-100 p-4 transition hover:border-rose-200 hover:shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-[#f24e1e]">
                          <Users className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {datasetMode === "taskdasher" ? "Customer Research" : "Wawancara Testimoni Alumni"}
                          </h4>
                          <span className="text-xs text-slate-400">Targeting</span>
                        </div>
                      </div>
                      {renderPriorityBadge("High")}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#f24e1e]" style={{ width: "42%" }} />
                      </div>
                      <span className="text-xs font-bold text-[#f24e1e]">42%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ==========================================
                ROW 3: PROJECTS DATA TABLE (Interactive)
                ========================================== */}
            <div className="rounded-3xl border border-[#edf0f7] bg-white p-6 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.04)]">
              {/* Table Controls Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-black tracking-tight text-slate-900">
                      Projects & Tasks
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
                      {filteredTasks.length} dari {tasks.length}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Daftar lengkap status, desainer penanggung jawab, dan level prioritas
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
                      {st}
                    </button>
                  ))}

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
                      <th className="pb-3 pl-2 w-10">Done</th>
                      <th className="pb-3 w-16">Visual</th>
                      <th className="pb-3">Designer</th>
                      <th className="pb-3">Task</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3">Priority</th>
                      <th className="pb-3">Last Updated</th>
                      <th className="pb-3 pr-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTasks.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-sm text-slate-400">
                          Tidak ada task yang sesuai dengan kriteria filter.
                        </td>
                      </tr>
                    ) : (
                      filteredTasks.map((t) => (
                        <tr
                          key={t.id}
                          className="group transition-colors hover:bg-blue-50/30"
                        >
                          {/* Checkbox */}
                          <td className="py-4 pl-2">
                            <input
                              type="checkbox"
                              checked={t.completed || false}
                              onChange={() => handleToggleTask(t.id)}
                              className="h-4 w-4 rounded-md border-slate-300 text-[#2979ff] focus:ring-[#2979ff] cursor-pointer"
                            />
                          </td>

                          {/* Visual Icon Badge */}
                          <td className="py-4">
                            <div
                              className={clsx(
                                "flex h-9 w-9 items-center justify-center rounded-xl text-base shadow-xs select-none",
                                t.visualBg
                              )}
                            >
                              {t.visualEmoji}
                            </div>
                          </td>

                          {/* Designer info */}
                          <td className="py-4">
                            <div className="flex items-center gap-3">
                              <PlayfulAvatar name={t.designer.name} role={t.designer.role} size="md" />
                              <div>
                                <span className="block font-bold text-slate-900">
                                  {t.designer.name}
                                </span>
                                <span className="block text-[11px] text-slate-400 font-medium">
                                  {t.designer.role}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Task Name & Category */}
                          <td className="py-4">
                            <div>
                              <span
                                className={clsx(
                                  "font-bold text-slate-800 transition",
                                  t.completed && "line-through text-slate-400"
                                )}
                              >
                                {t.task}
                              </span>
                              <span className="block text-xs font-semibold text-slate-400">
                                {t.category}
                              </span>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-4">{renderStatusPill(t.status)}</td>

                          {/* Priority */}
                          <td className="py-4">{renderPriorityBadge(t.priority)}</td>

                          {/* Last updated */}
                          <td className="py-4 text-xs font-medium text-slate-500">
                            {t.lastUpdated}
                          </td>

                          {/* Actions */}
                          <td className="py-4 pr-2 text-right">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition">
                              <button
                                type="button"
                                onClick={() => handleToggleTask(t.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                                title="Toggle selesai"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(t.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                title="Hapus task"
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
                ROW 4: CLIENT / MILESTONE CARDS (Grid 3)
                ========================================== */}
            <div>
              <div className="flex items-center justify-between pb-4">
                <div>
                  <h3 className="text-xl font-black tracking-tight text-slate-900">
                    Account & Client Milestones
                  </h3>
                  <p className="text-xs text-slate-500">
                    Progress eksternal berdasarkan deliverable utama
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
                          <h4 className="text-base font-black text-slate-900">{m.client}</h4>
                          <span className="text-xs font-medium text-slate-400">
                            {m.location}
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
                        <span className="text-xs font-bold text-slate-700">{m.status}</span>
                      </div>
                      {renderPriorityBadge(m.priority)}
                    </div>

                    {/* Milestones count */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>Milestones Completed:</span>
                        <span>
                          {m.completedMilestones} / {m.totalMilestones}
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
              <p>© {new Date().getFullYear()} Task Dasher Interactive Playground • Creative Dashboard</p>
              <div className="flex items-center gap-4">
                <span>Didesain dengan style Task Dasher Webflow</span>
                <span>•</span>
                <span>Bebas Template AI Slop</span>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* ==========================================
          MODAL: ADD NEW TASK
          ========================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-black text-slate-900">Tambah Task Baru</h3>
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
                  Judul Task
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Redesign Landing Page..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-[#2979ff] focus:outline-none focus:ring-2 focus:ring-[#2979ff]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Kategori
                  </label>
                  <select
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="Advertising">Advertising</option>
                    <option value="Branding">Branding</option>
                    <option value="Research">Research</option>
                    <option value="Sosmed">Sosmed</option>
                    <option value="Management">Management</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Prioritas
                  </label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as "High" | "Mid" | "Low")}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    <option value="High">High (Merah)</option>
                    <option value="Mid">Mid (Kuning)</option>
                    <option value="Low">Low (Hijau)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Designer / Penanggung Jawab
                </label>
                <input
                  type="text"
                  value={newTaskDesigner}
                  onChange={(e) => setNewTaskDesigner(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-900 focus:outline-none"
                />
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
                  Simpan Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
