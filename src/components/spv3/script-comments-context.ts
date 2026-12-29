"use client";
import { createContext, type ReactNode } from "react";
import type { MenuItem } from "@/components/spv3/comment-menu";
/** Komentar naskah yang ditampilkan di dalam panel QC. Terpisah dari ScriptReviewContext karena nilai konteks itu dikirim ke server. */
export const ScriptCommentsContext = createContext<{ node: ReactNode; composer: ReactNode; writing: boolean; menu: MenuItem[]; open: number; avatarFor: (id: string | null) => string | null | undefined } | null>(null);
