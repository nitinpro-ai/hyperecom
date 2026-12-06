"use client";
import { useState } from "react";
import { ProductImage } from "./ui";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, Math.max(0, images.length - 1));
  const move = (delta: number) => setSelected((index + delta + images.length) % images.length);
  return (
    <section aria-label={`${name} image gallery`} onKeyDown={e => {
      if (images.length < 2) return;
      if (e.key === "ArrowRight") { e.preventDefault(); move(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
    }}>
      <div className="relative">
        <ProductImage src={images[index] ?? null} label={`${name} — image ${index + 1}`} className="aspect-square w-full rounded-[var(--r-lg)] border border-line" />
        {images.length > 1 && <div className="absolute inset-x-2 top-1/2 flex justify-between">
          <button type="button" aria-label="Previous image" onClick={() => move(-1)} className="rounded-full bg-white px-4 py-3 text-xl text-slate-900 shadow">‹</button>
          <button type="button" aria-label="Next image" onClick={() => move(1)} className="rounded-full bg-white px-4 py-3 text-xl text-slate-900 shadow">›</button>
        </div>}
      </div>
      {images.length > 1 && <>
        <p aria-live="polite" className="mt-2 text-sm text-ink-3">Image {index + 1} of {images.length}</p>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2">{images.map((src, i) => (
          <button key={`${src}-${i}`} type="button" aria-label={`View image ${i + 1}`} aria-pressed={i === index} onClick={() => setSelected(i)} className={`shrink-0 rounded-lg border-2 ${i === index ? "border-teal-700" : "border-transparent"}`}>
            <ProductImage src={src} label={`${name} thumbnail ${i + 1}`} className="h-16 w-16 rounded-lg" />
          </button>
        ))}</div>
      </>}
    </section>
  );
}
