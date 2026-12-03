"use client";
/* eslint-disable @next/next/no-img-element, jsx-a11y/prefer-tag-over-role */

import { useEffect, useRef } from "react";

export interface LightboxImage {
  imageUrl: string;
  label: string;
  title: string;
  caption?: string;
}

interface Props {
  image: LightboxImage;
  onClose: () => void;
}

export default function Lightbox({ image, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      previous?.focus?.();
    };
  }, [onClose]);

  // Clicking the dark backdrop closes the lightbox; keyboard users have Escape and the Close button.
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={image.label}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lightbox-inner">
        <button ref={closeRef} type="button" className="btn btn-light lightbox-close" onClick={onClose}>
          Close
        </button>
        <img className="lightbox-img" src={image.imageUrl} alt={image.title ? `${image.label}: ${image.title}` : image.label} />
        <div className="lightbox-caption">
          <strong>{image.label}</strong>
          {image.title && <span> &middot; {image.title}</span>}
          {image.caption && <span className="lightbox-sub">{image.caption}</span>}
        </div>
      </div>
    </div>
  );
}
