"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { MAX_TITLE_LENGTH } from "@/lib/config";
import { ACCEPTED_IMAGE_TYPES, looksLikeImage, prepareImage } from "@/lib/image";
import type { MySubmission, Player } from "@/lib/types";

interface Props {
  player: Player;
  mySubmission: MySubmission | null;
  blobReady: boolean;
  submissionCount: number;
  onSubmitted: (submission: MySubmission) => void;
}

function formatBytes(bytes: number): string {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export default function SubmitPanel({ player, mySubmission, blobReady, submissionCount, onSubmitted }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [prepared, setPrepared] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [title, setTitle] = useState("");
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (mySubmission) {
    return (
      <section className="card" aria-labelledby="yours-heading">
        <p className="eyebrow">Submitted</p>
        <h2 id="yours-heading" className="section-title">Your drawing (final)</h2>
        <div className="final-drawing">
          <img src={mySubmission.imageUrl} alt={mySubmission.title || "Your drawing"} />
        </div>
        {mySubmission.title && <p className="final-title">{mySubmission.title}</p>}
        <p className="muted">
          Nice work. Voting opens when the organizer closes submissions. This page updates by itself.
        </p>
      </section>
    );
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setError(null);
    if (!looksLikeImage(file)) {
      setError("Please choose an image file (PNG, JPG, WEBP or HEIC).");
      return;
    }
    setProcessing(true);
    try {
      const blob = await prepareImage(file);
      setPrepared(blob);
      setFileName(file.name);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      setPrepared(null);
      setPreviewUrl(null);
      setError(err instanceof Error ? err.message : "That image could not be opened.");
    } finally {
      setProcessing(false);
    }
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  }

  function clearImage() {
    setPrepared(null);
    setPreviewUrl(null);
    setFileName("");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prepared) {
      setError("Please choose an image first.");
      return;
    }
    const ok = window.confirm("Drawings can't be changed after you submit. Submit this drawing?");
    if (!ok) return;

    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", new File([prepared], "drawing.jpg", { type: "image/jpeg" }));
      form.append("email", player.email);
      form.append("name", player.name);
      form.append("title", title.trim().slice(0, MAX_TITLE_LENGTH));
      const res = await fetch("/api/upload", { method: "POST", body: form, cache: "no-store" });
      const data = (await res.json().catch(() => null)) as
        | { ok: true; submission: MySubmission }
        | { ok: false; error?: string; message?: string }
        | null;
      if (!data) {
        setError(res.status === 413 ? "That image is too large. Please try a smaller one." : "The upload failed. Please try again.");
      } else if (data.ok) {
        onSubmitted(data.submission);
      } else {
        setError(data.error || data.message || "The upload failed. Please try again.");
      }
    } catch {
      setError("The upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  const busy = processing || uploading;

  return (
    <section className="card" aria-labelledby="submit-heading">
      <p className="eyebrow">Step 1 of 2</p>
      <h2 id="submit-heading" className="section-title">Submit your drawing</h2>
      <p className="muted">
        Draw the prompt on paper, a tablet or any app, then upload a photo or image of it. You get one submission, and it is final.
        Nobody sees other drawings until voting opens.
      </p>
      {!blobReady && (
        <div className="notice notice-error" role="alert">
          Image storage is not connected yet. Connect a Blob store to this project in Vercel (Storage tab), then redeploy. See README.
        </div>
      )}

      <form onSubmit={submit} className="submit-form">
        {previewUrl ? (
          <div className="preview">
            <img src={previewUrl} alt="Preview of your drawing" />
            <div className="preview-meta">
              <span className="muted small">
                {fileName} &middot; resized to {prepared ? formatBytes(prepared.size) : ""}
              </span>
              <button type="button" className="btn btn-secondary" onClick={clearImage} disabled={busy}>
                Choose a different image
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`dropzone${dragging ? " dropzone-active" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <p className="dropzone-title">{processing ? "Preparing your image..." : "Drag and drop your drawing here"}</p>
            <p className="muted small">PNG, JPG, WEBP or HEIC. Large photos are resized automatically.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => inputRef.current?.click()}
              disabled={busy || !blobReady}
            >
              Choose image
            </button>
            <input
              ref={inputRef}
              className="visually-hidden"
              type="file"
              accept={ACCEPTED_IMAGE_TYPES}
              onChange={onInputChange}
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>
        )}

        <label className="field-label" htmlFor="drawing-title">
          Title (optional)
        </label>
        <input
          id="drawing-title"
          className="input"
          type="text"
          maxLength={MAX_TITLE_LENGTH}
          placeholder="Give your masterpiece a name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
        />
        <p className="muted small">{title.length}/{MAX_TITLE_LENGTH} characters</p>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={!prepared || busy || !blobReady}>
          {uploading ? "Submitting..." : "Submit drawing"}
        </button>
      </form>
      <p className="muted small submit-count">
        {submissionCount === 1 ? "1 drawing submitted so far." : `${submissionCount} drawings submitted so far.`}
      </p>
    </section>
  );
}
