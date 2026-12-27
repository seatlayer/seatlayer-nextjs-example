"use client";

import { useEffect, useRef } from "react";

/**
 * The scrolling row of demos. On a narrow screen it starts at the demo you are
 * on, which could otherwise be outside the picture.
 */
export function SwitcherRow({ children }: { children: React.ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    const current = row?.querySelector('[aria-current="page"]');
    if (!row || !current) return;
    const rowBox = row.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    // Only this row moves; scrollIntoView() could move the page too.
    row.scrollLeft += box.left + box.width / 2 - (rowBox.left + rowBox.width / 2);
  }, []);

  return (
    <div className="sw-scroll" ref={rowRef}>
      {children}
    </div>
  );
}
