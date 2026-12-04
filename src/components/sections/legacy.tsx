"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { Counter } from "@/components/motion/counter";
import type { Dictionary } from "@/content/types";
import type { Book } from "@/types";
import { isUpload, pagePaths } from "@/data/site";
import { useSafeReducedMotion } from "@/hooks/use-safe-reduced-motion";
import { fmt, href, type Locale } from "@/i18n/config";
import { arrowNudge, cn, easeOutExpo, flipRtl } from "@/lib/utils";

interface LegacyProps {
  t: Dictionary["heritage"];
  locale: Locale;
  /** Kept for API compatibility; the editorial layout does not use artwork. */
  banner?: string;
  counts: { books: number; research: number; citations: number; hIndex: number };
  /** Books shown as a cover collage (up to nine) beside the portrait. */
  books: Pick<Book, "id" | "title" | "titleAr" | "cover">[];
  photo: string;
  /** "Cover of {title}" template for the covers' alt text. */
  coverAlt: string;
}

const viewport = { once: true, margin: "0px 0px -20% 0px" } as const;

/**
 * The legacy statement, set as a quiet editorial signature: one line, light weight,
 * framed by hairlines and whitespace. Only the current page language is shown.
 */
export function Legacy({ t, locale, counts, books, photo, coverAlt }: LegacyProps) {
  const reduce = useSafeReducedMotion();
  const isAr = locale === "ar";
  const quote = isAr ? t.phrase : t.title || t.translation;

  const stats: { key: keyof LegacyProps["counts"]; label: keyof Dictionary["heritage"]["archive"]; to?: string; suffix?: string }[] = [
    { key: "books", label: "books", to: `/${pagePaths.books}` },
    { key: "research", label: "works", to: `/${pagePaths.publications}` },
    { key: "citations", label: "citations" },
    { key: "hIndex", label: "hIndex" },
  ];

  const rise = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 14 } as const),
    whileInView: { opacity: 1, y: 0 },
    viewport,
    transition: { duration: 1.2, delay, ease: easeOutExpo },
  });

  return (
    <section id="legacy" aria-labelledby="legacy-title" className="relative z-10 scroll-mt-24 py-20 sm:py-24 lg:py-28">
      <div className="container-page">
        <figure className="mx-auto max-w-5xl text-center">
          <motion.p
            {...rise(0)}
            className={cn(
              "mb-12 text-muted-foreground sm:mb-16",
              isAr ? "text-sm" : "font-mono text-[11px] uppercase tracking-[0.35em]",
            )}
          >
            {t.eyebrow}
          </motion.p>

          {/* Hairline that opens from the centre */}
          <motion.span
            aria-hidden
            className="mx-auto mb-12 block h-px w-24 bg-foreground/25 sm:mb-14"
            initial={reduce ? false : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={viewport}
            transition={{ duration: 1.4, ease: easeOutExpo }}
          />

          <motion.blockquote
            initial={reduce ? false : { opacity: 0, y: 18, filter: "blur(6px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={viewport}
            transition={{ duration: 1.6, delay: 0.15, ease: easeOutExpo }}
          >
            <h2
              id="legacy-title"
              lang={locale}
              className={cn(
                "text-balance text-foreground lg:whitespace-nowrap",
                isAr
                  ? "font-[family-name:var(--font-amiri)] text-[2rem] font-normal leading-[1.7] sm:text-5xl lg:text-[3.5rem]"
                  : "font-display text-[1.75rem] font-light leading-[1.25] tracking-[-0.015em] sm:text-4xl lg:text-[2.35rem] xl:text-[2.65rem]",
              )}
            >
              {isAr
                ? quote
                : quote.split(/,\s*/).map((part, i, all) => (
                    <React.Fragment key={i}>
                      <span className="whitespace-nowrap">
                        {part}
                        {i < all.length - 1 ? "," : ""}
                      </span>
                      {i < all.length - 1 ? " " : ""}
                    </React.Fragment>
                  ))}
            </h2>
          </motion.blockquote>

          <motion.span
            aria-hidden
            className="mx-auto mt-10 block h-px w-24 bg-foreground/25 sm:mt-12"
            initial={reduce ? false : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={viewport}
            transition={{ duration: 1.4, delay: 0.3, ease: easeOutExpo }}
          />

          <motion.figcaption
            {...rise(0.45)}
            className={cn(
              "mx-auto mt-8 max-w-xl text-base text-muted-foreground text-pretty sm:text-[1.05rem]",
              isAr ? "leading-loose" : "leading-relaxed",
            )}
          >
            {t.text}
          </motion.figcaption>
        </figure>

        {/* The collection: nine covers and the portrait in one frame, with a short statement */}
        {books.length > 0 && (
          <motion.div {...rise(0.1)} className="mx-auto mt-10 grid max-w-5xl items-center gap-8 sm:mt-12 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
            <div className="neu rounded-3xl p-2.5 sm:p-3">
              <div className="grid gap-1.5 sm:grid-cols-[1.3fr_1fr]">
                <ul className="order-last grid grid-cols-3 gap-1.5 sm:order-none">
                  {books.slice(0, 9).map((book) => {
                    const title = isAr && book.titleAr ? book.titleAr : book.title;
                    return (
                      <li key={book.id}>
                        <Link
                          href={href(locale, `/${pagePaths.books}/${book.id}`)}
                          aria-label={title}
                          className="group relative block aspect-[2/3] overflow-hidden rounded-md bg-muted outline-none ring-primary/60 transition-transform duration-500 hover:-translate-y-0.5 focus-visible:ring-2"
                        >
                          {book.cover && (
                            <Image
                              src={book.cover}
                              alt={fmt(coverAlt, { title })}
                              fill
                              sizes="(min-width: 1024px) 120px, 28vw"
                              unoptimized={isUpload(book.cover)}
                              className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-muted sm:aspect-auto">
                  <Image
                    src={photo}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 220px, 90vw"
                    unoptimized={isUpload(photo)}
                    className="object-cover object-top"
                  />
                </div>
              </div>
            </div>

            <div className="text-start">
              <p className={cn("text-base text-muted-foreground text-pretty sm:text-lg", isAr ? "leading-[2]" : "leading-[1.8]")}>{t.bio}</p>
              <Link
                href={href(locale, `/${pagePaths.books}`)}
                className="group mt-7 inline-flex items-center gap-2 text-sm font-medium text-foreground transition-colors hover:text-primary"
              >
                {t.explore} <ArrowUpRight className={cn("size-4", arrowNudge, flipRtl)} aria-hidden />
              </Link>
            </div>
          </motion.div>
        )}

        {/* The archive in numbers: a quiet ruled index */}
        <motion.div {...rise(0.2)} className="mx-auto mt-12 max-w-5xl sm:mt-14">
          <p className={cn("mb-6 text-center text-muted-foreground", isAr ? "text-sm" : "font-mono text-[11px] uppercase tracking-[0.3em]")}>
            {t.archiveTitle}
          </p>
          <ul className="grid grid-cols-2 border-t border-border sm:grid-cols-4 lg:grid-cols-4">
            {stats.map(({ key, label, to, suffix }) => {
              const body = (
                <>
                  <span className="block font-display text-3xl font-light tabular-nums text-foreground transition-colors duration-500 group-hover:text-primary sm:text-4xl">
                    <Counter value={counts[key]} suffix={suffix} />
                  </span>
                  <span className="mt-2 block text-xs leading-snug text-muted-foreground">{t.archive[label]}</span>
                </>
              );
              return (
                <li key={key} className="border-b border-border lg:border-b-0 lg:[&:not(:last-child)]:border-e">
                  {to ? (
                    <Link
                      href={href(locale, to)}
                      className="group block h-full px-3 py-7 text-center transition-colors duration-500 hover:bg-foreground/[0.025]"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="h-full px-3 py-7 text-center">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}
