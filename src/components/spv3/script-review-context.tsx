"use client";
import {createContext} from "react";
export type ScriptReviewContextValue={id:string;kind:"ad"|"content";version:string;ready:boolean};
export const ScriptReviewContext=createContext<ScriptReviewContextValue|null>(null);
