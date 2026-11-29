import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Search } from "lucide-react";
import { INDIAN_STATES } from "../constants/indianStates";
import { useLenisNestedScroll } from "../hooks/useLenisNestedScroll";

export interface StateThemeDropdownProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  placeholder?: string;
  hasError?: boolean;
  id?: string;
}

export default function StateThemeDropdown({
  value,
  onChange,
  disabled = false,
  className = "",
  buttonClassName = "",
  placeholder = "Select State",
  hasError = false,
  id,
}: StateThemeDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openUpwards, setOpenUpwards] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const bindListScroll = useLenisNestedScroll();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSearch("");
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        if (spaceBelow < 280 && rect.top > 280) {
          setOpenUpwards(true);
        } else {
          setOpenUpwards(false);
        }
      }
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  const handleDropdownWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    if (listRef.current) {
      listRef.current.scrollTop += e.deltaY;
    }
  };

  const filteredStates = INDIAN_STATES.filter((state) =>
    state.toLowerCase().includes(search.toLowerCase().trim()),
  );

  const selectedState = INDIAN_STATES.find(
    (s) => s.toLowerCase() === (value || "").toLowerCase().trim(),
  );

  const displayText = selectedState || value || placeholder;

  const stateClasses = hasError
    ? "!border-red-400 bg-red-50/20"
    : isOpen
    ? "!border-[#549E9E] !ring-4 !ring-[#549E9E]/10 bg-white"
    : "hover:border-[#549E9E]";

  const buttonClasses = buttonClassName
    ? `${buttonClassName} ${stateClasses}`
    : `px-4 py-2.5 border rounded-lg text-sm font-bold border-gray-200 bg-white ${stateClasses} text-gray-800`;

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 text-left transition-all outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${buttonClasses} ${
          !value ? "text-gray-400" : ""
        }`}
      >
        <span
          className={`truncate ${
            !value ? "text-gray-400 font-normal" : "text-gray-800 font-bold"
          }`}
        >
          {displayText}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#549E9E] transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          data-lenis-prevent
          data-lenis-prevent-wheel
          onWheel={handleDropdownWheel}
          className={`absolute left-0 right-0 ${
            openUpwards ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } z-[120] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl py-1 max-h-72 flex flex-col overscroll-contain`}
        >
          <div className="p-2 border-b border-gray-100 bg-white shrink-0 sticky top-0 z-10">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search state..."
                className="w-full pl-8 pr-3 py-1.5 text-xs font-bold bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-[#549E9E] focus:bg-white text-gray-800 placeholder:text-gray-400"
              />
            </div>
          </div>

          <div
            ref={(node) => {
              listRef.current = node;
              bindListScroll(node);
            }}
            data-lenis-prevent
            data-lenis-prevent-wheel
            onWheel={(e) => e.stopPropagation()}
            className="overflow-y-auto max-h-56 py-1 overscroll-contain"
          >
            {filteredStates.length > 0 ? (
              filteredStates.map((st) => {
                const isSelected =
                  (value || "").toLowerCase().trim() === st.toLowerCase();
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      onChange(st);
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#549E9E] text-white"
                        : "text-gray-700 hover:bg-[#e7f5f4] hover:text-[#2d8789]"
                    }`}
                  >
                    <span>{st}</span>
                    {isSelected && <Check size={14} />}
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-3 text-xs text-gray-400 text-center font-medium">
                No state found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
