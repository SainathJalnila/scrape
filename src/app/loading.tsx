'use client';

import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/80 backdrop-blur-md">
      <Loader2 className="h-10 w-10 text-zinc-100 animate-spin" />
    </div>
  );
}
