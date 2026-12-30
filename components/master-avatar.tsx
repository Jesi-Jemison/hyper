"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
type Profile = { name: string | null; avatar: string | null };
async function profile(userId: string, changes?: Profile): Promise<Profile> {
  const res = await fetch("/api/workspace", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "master-profile", userId, changes }),
  });
  if (!res.ok) throw Error("Reconnect your account and retry.");
  return res.json();
}
export function MasterAvatar({ userId }: { userId: string }) {
  const [value, set] = useState<Profile | null>(null),
    [busy, working] = useState(false),
    [message, status] = useState("");
  useEffect(() => {
    let current = true;
    profile(userId)
      .then((v) => {
        if (current) set(v);
      })
      .catch(() => {
        if (current) status("Profile unavailable. Refresh to retry.");
      });
    return () => {
      current = false;
    };
  }, [userId]);
  async function upload(file: File) {
    if (!value) return;
    working(true);
    try {
      if (file.size > 12000000 || !/^image\/(jpeg|png|webp)$/.test(file.type))
        throw Error();
      const bitmap = await createImageBitmap(file),
        canvas = document.createElement("canvas"),
        size = Math.min(bitmap.width, bitmap.height);
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error();
      ctx.drawImage(
        bitmap,
        (bitmap.width - size) / 2,
        (bitmap.height - size) / 2,
        size,
        size,
        0,
        0,
        192,
        192,
      );
      bitmap.close();
      set({ ...value, avatar: canvas.toDataURL("image/jpeg", 0.8) });
      status("Ready to save.");
    } catch {
      status("Choose a JPG, PNG or WebP under 12 MB.");
    } finally {
      working(false);
    }
  }
  return (
    <details>
      <summary>My name and master avatar</summary>
      <p>
        Habitat members see this profile when you follow Hyper. A Habitat photo
        takes priority for that search.
      </p>
      {value && (
        <form
          className="paste-import"
          onSubmit={async (event) => {
            event.preventDefault();
            working(true);
            try {
              set(await profile(userId, value));
              status("Saved. Reopen Habitat to see the change.");
            } catch {
              status("Profile could not be saved. Reconnect and retry.");
            } finally {
              working(false);
            }
          }}
        >
          {value.avatar && (
            <Image
              unoptimized
              src={value.avatar}
              alt="Profile preview"
              width={72}
              height={72}
            />
          )}
          <label>
            Display name
            <input
              maxLength={60}
              disabled={busy}
              value={value.name || ""}
              onChange={(event) => set({ ...value, name: event.target.value })}
            />
          </label>
          <label>
            Account photo
            <input
              type="file"
              disabled={busy}
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
            />
          </label>
          <button
            type="button"
            className="button secondary small"
            disabled={busy}
            onClick={() => set({ ...value, avatar: null })}
          >
            Remove photo
          </button>
          <button className="button primary small" disabled={busy}>
            Save profile
          </button>
        </form>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
