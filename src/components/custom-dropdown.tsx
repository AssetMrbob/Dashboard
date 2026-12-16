"use client";

import { useState, useRef, useEffect, useId, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { ChevronDown, Check, Plus, Search, X } from "lucide-react";

export type DropdownOption = {
  value: string;
  label: string;
  badge?: string;
  badgeTone?: "kobalt" | "hijau" | "kunyit" | "neutral";
};

type Props = {
  value: string | null | undefined;
  onChange: (val: string | null) => void;
  options: DropdownOption[];
  placeholder?: string;
  allowCustom?: boolean;
  customLabelPrefix?: string;
  onRegisterCustom?: (customVal: string) => void | Promise<void>;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  clearable?: boolean;
  clearLabel?: string;
  renderTrigger?: (selected: DropdownOption | undefined, isOpen: boolean) => React.ReactNode;
  align?: "left" | "right";
  size?: "sm" | "md";
  ariaLabel?: string;
  inlineMenu?: boolean;
};

const PHONE_QUERY = "(max-width: 767.98px)";
function subscribePhone(cb: () => void) { const m = window.matchMedia(PHONE_QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }

export function CustomDropdown({
  value,
  onChange,
  options,
  placeholder = "Pilih…",
  allowCustom = false,
  customLabelPrefix = "+ Daftarkan",
  onRegisterCustom,
  disabled = false,
  className,
  triggerClassName,
  clearable = true,
  clearLabel = "Kosongkan",
  renderTrigger,
  align = "left",
  size = "md",
  ariaLabel,
  inlineMenu = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // HP: daftar pilihan tampil sebagai pop-up di tengah atas layar (tidak terpotong, tidak tertutup keyboard).
  const phone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ??
    (allowCustom && value ? { value, label: value } : undefined);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node) && !menuRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Fokuskan input pencarian saat dropdown terbuka
  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [open]);

  const filtered = options.filter(
    (o) =>
      o.label.toLowerCase().includes(search.toLowerCase()) ||
      o.value.toLowerCase().includes(search.toLowerCase())
  );

  const trimmedSearch = search.trim();
  const exactMatchExists = options.some(
    (o) => o.value.toLowerCase() === trimmedSearch.toLowerCase()
  );
  const canAddCustom = allowCustom && trimmedSearch.length > 0 && !exactMatchExists;

  const handleSelect = (val: string | null) => {
    onChange(val);
    setOpen(false);
    setSearch("");
  };

  const handleAddCustom = async () => {
    if (!trimmedSearch) return;
    if (onRegisterCustom) {
      await onRegisterCustom(trimmedSearch);
    }
    onChange(trimmedSearch);
    setOpen(false);
    setSearch("");
  };

  const asPeek = phone && !inlineMenu;
  return (
    <div ref={containerRef} className={clsx("relative inline-block w-full", className)}>
      {/* Tombol Pemicu (Trigger) */}
      {renderTrigger ? (
        <div onClick={() => !disabled && setOpen(!open)}>{renderTrigger(selected, open)}</div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-label={ariaLabel}
          className={clsx(
            "w-full flex items-center justify-between gap-1.5 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
            size === "sm" ? "h-8 px-2 text-xs" : "h-9 px-2.5 text-xs sm:text-sm",
            open
              ? "border-kobalt ring-2 ring-kobalt/20 bg-surface"
              : "border-control/40 hover:border-control bg-surface hover:bg-sunken text-main",
            triggerClassName
          )}
        >
          <span className="truncate flex-1">
            {selected ? (
              <span className="font-medium text-main">{selected.label}</span>
            ) : (
              <span className="text-muted">{placeholder}</span>
            )}
          </span>
          <ChevronDown
            className={clsx(
              "size-3.5 text-muted transition-transform shrink-0",
              open && "rotate-180"
            )}
          />
        </button>
      )}

      {/* Menu Dropdown Menu (Pop-up Elegan Anti-Slop) */}
      {open && !asPeek && (
        <div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          className={clsx(
            "z-50 mt-1 min-w-[200px] w-full rounded-xl border border-line bg-surface p-1.5 shadow-xl animate-in fade-in-0 zoom-in-95",
            asPeek ? "max-h-[70dvh] max-w-[440px] overflow-y-auto" : "max-w-xs",
            asPeek ? "relative" : inlineMenu ? "relative" : "absolute",
            !asPeek && (align === "right" ? "right-0" : "left-0")
          )}
        >
          {/* Kolom Pencarian & Input Baru */}
          <div className="relative mb-1.5">
            <Search className="size-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (canAddCustom) {
                    handleAddCustom();
                  } else if (filtered.length > 0) {
                    handleSelect(filtered[0].value);
                  }
                }
              }}
              placeholder={allowCustom ? "Cari / ketik nama baru…" : "Cari pilihan…"}
              className="w-full h-8 pl-8 pr-7 text-xs bg-sunken rounded-lg border border-line focus:outline-none focus:border-kobalt focus:ring-1 focus:ring-kobalt text-main placeholder:text-muted"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-main"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Opsi Tambah Manual (Daftarkan Baru) */}
          {canAddCustom && (
            <button
              type="button"
              onClick={handleAddCustom}
              className="w-full text-left px-2.5 py-2 mb-1 rounded-lg text-xs font-bold bg-kobalt-soft text-kobalt hover:bg-kobalt-soft/80 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="size-3.5 shrink-0" />
              <span className="truncate">
                {customLabelPrefix} &quot;<strong>{trimmedSearch}</strong>&quot;
              </span>
            </button>
          )}

          {/* Daftar Opsi Tersedia */}
          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
            {clearable && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => handleSelect(null)}
                className={clsx(
                  "w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between cursor-pointer",
                  !value
                    ? "bg-sunken text-main font-semibold"
                    : "text-muted hover:bg-sunken hover:text-main"
                )}
              >
                <span>{clearLabel}</span>
                {!value && <Check className="size-3 text-kobalt" />}
              </button>
            )}

            {filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  className={clsx(
                    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer",
                    isSelected
                      ? "bg-kobalt-soft text-kobalt font-bold"
                      : "text-main hover:bg-sunken"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {opt.badge && (
                      <span
                        className={clsx(
                          "px-1.5 py-0.5 rounded text-[10px] font-semibold",
                          opt.badgeTone === "kunyit"
                            ? "bg-kunyit-soft text-kunyit-text"
                            : opt.badgeTone === "hijau"
                            ? "bg-hijau-soft text-hijau"
                            : "bg-sunken text-muted"
                        )}
                      >
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && <Check className="size-3.5 text-kobalt" />}
                  </div>
                </button>
              );
            })}

            {filtered.length === 0 && !canAddCustom && (
              <div className="py-4 text-center text-xs text-muted">
                Tidak ada pilihan ditemukan
              </div>
            )}
          </div>
        </div>
      )}
      {open && asPeek && createPortal(
        <div
          style={{ pointerEvents: "auto" }}
          className="fixed inset-0 z-[70] flex items-start justify-center bg-black/45 px-3 pt-[max(56px,calc(env(safe-area-inset-top)+24px))] text-main"
          onMouseDown={(e) => { if (e.target === e.currentTarget) { setOpen(false); setSearch(""); } }}
        >
        <div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          className={clsx(
            "z-50 mt-1 min-w-[200px] w-full rounded-xl border border-line bg-surface p-1.5 shadow-xl animate-in fade-in-0 zoom-in-95",
            asPeek ? "max-h-[70dvh] max-w-[440px] overflow-y-auto" : "max-w-xs",
            asPeek ? "relative" : inlineMenu ? "relative" : "absolute",
            !asPeek && (align === "right" ? "right-0" : "left-0")
          )}
        >
          {/* Kolom Pencarian & Input Baru */}
          <div className="relative mb-1.5">
            <Search className="size-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (canAddCustom) {
                    handleAddCustom();
                  } else if (filtered.length > 0) {
                    handleSelect(filtered[0].value);
                  }
                }
              }}
              placeholder={allowCustom ? "Cari / ketik nama baru…" : "Cari pilihan…"}
              className="w-full h-8 pl-8 pr-7 text-xs bg-sunken rounded-lg border border-line focus:outline-none focus:border-kobalt focus:ring-1 focus:ring-kobalt text-main placeholder:text-muted"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-main"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Opsi Tambah Manual (Daftarkan Baru) */}
          {canAddCustom && (
            <button
              type="button"
              onClick={handleAddCustom}
              className="w-full text-left px-2.5 py-2 mb-1 rounded-lg text-xs font-bold bg-kobalt-soft text-kobalt hover:bg-kobalt-soft/80 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="size-3.5 shrink-0" />
              <span className="truncate">
                {customLabelPrefix} &quot;<strong>{trimmedSearch}</strong>&quot;
              </span>
            </button>
          )}

          {/* Daftar Opsi Tersedia */}
          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
            {clearable && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => handleSelect(null)}
                className={clsx(
                  "w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between cursor-pointer",
                  !value
                    ? "bg-sunken text-main font-semibold"
                    : "text-muted hover:bg-sunken hover:text-main"
                )}
              >
                <span>{clearLabel}</span>
                {!value && <Check className="size-3 text-kobalt" />}
              </button>
            )}

            {filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  className={clsx(
                    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer",
                    isSelected
                      ? "bg-kobalt-soft text-kobalt font-bold"
                      : "text-main hover:bg-sunken"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {opt.badge && (
                      <span
                        className={clsx(
                          "px-1.5 py-0.5 rounded text-[10px] font-semibold",
                          opt.badgeTone === "kunyit"
                            ? "bg-kunyit-soft text-kunyit-text"
                            : opt.badgeTone === "hijau"
                            ? "bg-hijau-soft text-hijau"
                            : "bg-sunken text-muted"
                        )}
                      >
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && <Check className="size-3.5 text-kobalt" />}
                  </div>
                </button>
              );
            })}

            {filtered.length === 0 && !canAddCustom && (
              <div className="py-4 text-center text-xs text-muted">
                Tidak ada pilihan ditemukan
              </div>
            )}
          </div>
        </div>
        </div>,
        (document.querySelector("[data-spv3]") as HTMLElement | null) ?? document.body
      )}
    </div>
  );
}
