"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ImageIcon,
  Upload,
  Check,
  Loader2,
  RefreshCw,
  Search,
  X,
  FileVideo,
} from "lucide-react";

/**
 * Pick an image from the CDN library, or upload a new one into it.
 *
 * Uploads go through the existing per-entity upload routes (which convert to
 * WebP and cap width), so a file added here lands in the same place and format
 * as one added anywhere else — and then shows up in the gallery immediately.
 */

type MediaFile = {
  name: string;
  url: string;
  size: number;
  updatedAt: string | null;
  type: "IMAGE" | "VIDEO" | "FILE";
  folder: string;
};

const FOLDER_LABELS: Record<string, string> = {
  articles: "Άρθρα",
  services: "Υπηρεσίες",
  works: "Έργα",
  "case-studies": "Case studies",
  sectors: "Κλάδοι",
  downloads: "Λήψεις",
  logos: "Λογότυπα",
  "brand-logos": "Λογότυπα πελατών",
  newsletter: "Newsletter",
  media: "Γενικά",
};

function humanSize(bytes: number): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function MediaPicker({
  open,
  onOpenChange,
  onSelect,
  currentUrl,
  defaultFolder = "articles",
  uploadEndpoint = "/api/admin/articles/upload",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (url: string) => void;
  currentUrl?: string | null;
  defaultFolder?: string;
  /** Route that stores the file. Defaults to the articles uploader. */
  uploadEndpoint?: string;
}) {
  const [folder, setFolder] = React.useState(defaultFolder);
  const [folders, setFolders] = React.useState<string[]>([defaultFolder]);
  const [files, setFiles] = React.useState<MediaFile[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [picked, setPicked] = React.useState<string | null>(currentUrl ?? null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async (f: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/media?folder=${encodeURIComponent(f)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Η φόρτωση απέτυχε");
      setFiles(data.files || []);
      if (Array.isArray(data.folders)) setFolders(data.folders);
    } catch (error: any) {
      toast.error(error.message);
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      setPicked(currentUrl ?? null);
      load(folder);
    }
    // currentUrl intentionally excluded: re-syncing mid-session would fight the
    // user's in-dialog selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, folder, load]);

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    setUploading(true);
    const tid = toast.loading(
      fileList.length > 1 ? `Μεταφόρτωση ${fileList.length} αρχείων…` : "Μεταφόρτωση…"
    );
    try {
      let lastUrl: string | null = null;
      for (const file of Array.from(fileList)) {
        const body = new FormData();
        body.append("file", file);
        // The generic uploader needs the destination; the per-entity routes
        // hard-code theirs and ignore this field.
        body.append("folder", folder);
        const res = await fetch(uploadEndpoint, { method: "POST", body });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Η μεταφόρτωση απέτυχε");
        lastUrl = data.url;
      }
      toast.success("Ολοκληρώθηκε", { id: tid });
      if (lastUrl) setPicked(lastUrl);
      await load(folder);
    } catch (error: any) {
      toast.error(error.message, { id: tid });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const visible = files.filter(
    (f) => f.type !== "FILE" && f.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[88vh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 py-4 border-b border-border">
          <DialogTitle className="text-base font-semibold text-foreground">
            Βιβλιοθήκη Πολυμέσων
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Επιλέξτε υπάρχον αρχείο ή ανεβάστε νέο. Οι εικόνες μετατρέπονται αυτόματα σε WebP.
          </DialogDescription>
        </DialogHeader>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-border bg-muted">
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="h-8 rounded border border-input bg-white px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Φάκελος"
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                {FOLDER_LABELS[f] ?? f}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[10rem]">
            <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Αναζήτηση ονόματος…"
              className="h-8 rounded border-input pl-7 text-xs"
            />
          </div>

          <Button
            type="button"
            variant="ghost"
            onClick={() => load(folder)}
            disabled={loading}
            className="h-8 px-2 text-xs text-muted-foreground"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>

          <Label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded bg-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-primary/90">
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Μεταφόρτωση
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              multiple
              accept="image/*,video/*"
              disabled={uploading}
              onChange={(e) => handleUpload(e.target.files)}
            />
          </Label>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4 bg-white min-h-[17.5rem]">
          {loading ? (
            <div className="flex h-full items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-muted-foreground">
              <ImageIcon className="h-8 w-8 opacity-30" />
              <p className="text-xs font-semibold">
                {query ? "Κανένα αρχείο δεν ταιριάζει." : "Ο φάκελος είναι κενός."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {visible.map((f) => {
                const isPicked = picked === f.url;
                return (
                  <button
                    key={f.url}
                    type="button"
                    onClick={() => setPicked(f.url)}
                    onDoubleClick={() => {
                      onSelect(f.url);
                      onOpenChange(false);
                    }}
                    aria-pressed={isPicked}
                    className={`group relative overflow-hidden rounded-lg border text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isPicked
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-border hover:border-input"
                    }`}
                  >
                    <div className="flex aspect-[4/3] items-center justify-center bg-muted">
                      {f.type === "IMAGE" ? (
                        <img
                          src={f.url}
                          alt={f.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileVideo className="h-7 w-7 text-muted-foreground" />
                      )}
                    </div>
                    {isPicked && (
                      <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    <div className="px-2 py-1.5">
                      <p className="truncate text-xs font-medium text-foreground">{f.name}</p>
                      <p className="text-[length:var(--text-2xs)] text-muted-foreground">{humanSize(f.size)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted px-5 py-3">
          <p className="truncate text-xs text-muted-foreground">
            {picked ? (
              <span className="font-mono text-primary">{picked.split("/").pop()}</span>
            ) : (
              "Δεν έχει επιλεγεί αρχείο"
            )}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {picked && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPicked(null)}
                className="h-8 px-3 text-xs text-muted-foreground"
              >
                <X className="mr-1 h-3.5 w-3.5" />
                Καθαρισμός
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="h-8 px-3 text-xs text-muted-foreground"
            >
              Ακύρωση
            </Button>
            <Button
              type="button"
              disabled={!picked}
              onClick={() => {
                if (picked) onSelect(picked);
                onOpenChange(false);
              }}
              className="h-8 bg-primary px-4 text-xs font-semibold text-white hover:bg-primary/90"
            >
              Επιλογή
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
