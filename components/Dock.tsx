"use client";

import {
  ArrowUp,
  BookOpen,
  Briefcase,
  Code2,
  FolderGit2,
  Home,
  Mail,
  Menu,
  Moon,
  Sun,
  User,
  type LucideIcon,
} from "lucide-react";
import { toggleTheme } from "./ThemeToggle";
import { scrollToY } from "@/lib/scroll";

/**
 * Floating dock: a plain bar of icon + label buttons.
 * Nothing moves or grows under the pointer, so every target stays where you aim.
 * Phones show the essentials (the rest is in Menu); wider screens show all pages.
 */

type Item = { id: string; label: string; Icon: LucideIcon; wideOnly?: boolean };

const PAGES: Item[] = [
  { id: "home", label: "Home", Icon: Home },
  { id: "experience", label: "Experience", Icon: Briefcase, wideOnly: true },
  { id: "skills", label: "Stack", Icon: Code2, wideOnly: true },
  { id: "work", label: "Projects", Icon: FolderGit2 },
  { id: "about", label: "About", Icon: User },
  { id: "blog", label: "Blog", Icon: BookOpen, wideOnly: true },
  { id: "contact", label: "Contact", Icon: Mail },
];

const ICON = { size: 19, strokeWidth: 1.8, "aria-hidden": true } as const;

export default function Dock({
  visible,
  active,
  onGo,
  onMenu,
}: {
  visible: boolean;
  active: string;
  onGo: (id: string, from?: Element) => void;
  onMenu: () => void;
}) {
  return (
    <div className={`dock-wrap ${visible ? "dock-in" : ""}`}>
      <div role="navigation" aria-label="Quick navigation" className="dock-bar">
        {PAGES.map(({ id, label, Icon, wideOnly }) => (
          <button
            key={id}
            type="button"
            data-nav-id={id}
            aria-current={active === id ? "page" : undefined}
            onClick={(e) => onGo(id, e.currentTarget)}
            className={`dock-item ${wideOnly ? "max-sm:!hidden" : ""}`}
          >
            <Icon {...ICON} />
            {label}
          </button>
        ))}

        <span aria-hidden className="dock-divider" />

        <button type="button" onClick={(e) => toggleTheme(e.currentTarget)} aria-label="Switch theme" className="dock-item max-sm:!hidden">
          <Sun {...ICON} className="theme-sun" />
          <Moon {...ICON} className="theme-moon" />
          Theme
        </button>
        <button type="button" onClick={onMenu} className="dock-item sm:!hidden">
          <Menu {...ICON} />
          Menu
        </button>
        <button type="button" onClick={() => scrollToY(0)} className="dock-item">
          <ArrowUp {...ICON} />
          Top
        </button>
      </div>
    </div>
  );
}
