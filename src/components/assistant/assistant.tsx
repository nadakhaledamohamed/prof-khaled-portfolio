"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { UI } from "./strings";

// The chat UI is loaded only when first opened, so it adds nothing to the initial page weight.
const AssistantPanel = dynamic(() => import("./panel").then((m) => m.AssistantPanel), { ssr: false });

/** Floating research assistant: a glass launcher at the bottom-start corner and a lazy-loaded chat panel. */
export function Assistant({ locale }: { locale: Locale }) {
  const [open, setOpen] = React.useState(false);
  const ui = UI[locale];
  const btn = React.useRef<HTMLButtonElement>(null);
  const close = React.useCallback(() => {
    setOpen(false);
    btn.current?.focus();
  }, []);

  return (
    <>
      <AnimatePresence>{open && <AssistantPanel key="panel" locale={locale} onClose={close} />}</AnimatePresence>
      <motion.button
        ref={btn}
        type="button"
        aria-label={open ? ui.close : ui.open}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.6, type: "spring", stiffness: 280, damping: 20 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className={`group fixed bottom-5 start-5 z-[97] grid size-14 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-white shadow-[0_12px_30px_-8px_rgb(50_70_211/0.55)] sm:bottom-8 sm:start-8 ${open ? "max-sm:hidden" : ""}`}
      >
        {!open && <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-primary/25 [animation-duration:3.2s]" />}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={open ? "x" : "s"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
            {open ? <X className="size-5" /> : <Sparkles className="size-5" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </>
  );
}
