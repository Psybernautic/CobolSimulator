"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function EnterCoreButton() {
  const phrase = "ENTER THE CORE";
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index >= phrase.length) return;
    const timer = setTimeout(() => setIndex((current) => current + 1), 80);
    return () => clearTimeout(timer);
  }, [index, phrase.length]);

  const shown = useMemo(() => phrase.slice(0, index), [index, phrase]);

  return (
    <Button asChild size="lg" variant="terminal" className="group relative overflow-hidden rounded-none px-7 uppercase">
      <Link href="/dashboard" className="vhs-noise">
        <span className="font-retro text-2xl tracking-[0.2em] text-terminal sm:text-3xl">{shown}</span>
        <ArrowRight className="ml-3 h-4 w-4 text-amber transition-transform duration-300 group-hover:translate-x-1" />
      </Link>
    </Button>
  );
}
