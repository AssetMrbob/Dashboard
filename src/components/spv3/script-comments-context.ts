"use client";
import { createContext, type ReactNode } from "react";
/** Komentar naskah yang ditampilkan di dalam panel QC. Terpisah dari ScriptReviewContext karena nilai konteks itu dikirim ke server. */
export const ScriptCommentsContext = createContext<{ node: ReactNode; count: number; open: number } | null>(null);
