"use client";
import { createContext } from "react";
export const ScriptPeekContext = createContext<((guard: (()=>Promise<boolean>) | null)=>void) | null>(null);
