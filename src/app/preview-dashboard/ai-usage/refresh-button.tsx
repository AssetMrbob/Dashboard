"use client";
import { useFormStatus } from "react-dom";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshUsageButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" size="sm" variant="secondary" disabled={pending}><RefreshCw size={14} className={pending?"animate-spin motion-reduce:animate-none":undefined}/>{pending?"Memuat…":"Refresh"}</Button>;
}
