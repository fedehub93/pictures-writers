"use client";
import { MediaType } from "@/generated/prisma";
import Image from "next/image";
import axios from "axios";
import {
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
} from "react";
import { File, Loader2, Upload } from "lucide-react";
import { useDebounceValue } from "usehooks-ts";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Separator } from "@/shared/ui/separator";

import { useModal } from "@/app/(admin)/_hooks/use-modal-store";
import { ScrollArea } from "@/shared/ui/scroll-area";
import { Button } from "@/shared/ui/button";
import { MEDIA_SEARCH_DEBOUNCE_MS } from "@/modules/media/constants";
import { useMediaInfiniteQuery } from "@/modules/media/hooks/use-media-infinite-query";
import { useMediaInvalidation } from "@/modules/media/hooks/use-media-invalidation";
import type { MediaLibraryItem } from "@/modules/media/lib/media-library";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { usePermission } from "@/shared/providers/authorization-provider";

function readMediaType(data: unknown): MediaType | undefined {
  if (typeof data !== "object" || data === null || !("mediaType" in data)) {
    return undefined;
  }

  const value = (data as { mediaType?: unknown }).mediaType;
  return typeof value === "string" &&
    (Object.values(MediaType) as string[]).includes(value)
    ? (value as MediaType)
    : undefined;
}

export const SelectMediaModal = () => {
  const {
    isOpen,
    onClose,
    type: modalType,
    onCallback,
    data,
  } = useModal();
  const { invalidateLibrary } = useMediaInvalidation();
  const canCreate = usePermission(PERMISSIONS.MEDIA_CREATE);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounceValue(search, MEDIA_SEARCH_DEBOUNCE_MS);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const isModalOpen = isOpen && modalType === "selectMedia";
  const mediaType = readMediaType(data);

  const { data: list, fetchNextPage, hasNextPage, isFetchingNextPage, status } =
    useMediaInfiniteQuery({
      search: debouncedSearch,
      enabled: isModalOpen,
      type: mediaType,
    });

  const items = list?.pages.flatMap((group) => group.items) ?? [];
  const hasSearch = debouncedSearch.trim().length > 0;
  const isInitialError = status === "error" && items.length === 0;

  const onSelect = (media: MediaLibraryItem) => {
    onCallback(media);
    handleClose();
  };

  const handleClose = () => {
    dragDepth.current = 0;
    setIsDragging(false);
    setUploadError(null);
    onClose();
  };

  const uploadFile = async (file: File) => {
    if (!canCreate || isUploading) return;

    if (!file.type.startsWith("image/")) {
      setUploadError("Only image files can be uploaded.");
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", file.name);

      const response = await axios.post("/api/media", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      void invalidateLibrary();
      onSelect(response.data as MediaLibraryItem);
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;

      if (
        axios.isAxiosError(error) &&
        error.response?.status === 409 &&
        data?.media
      ) {
        void invalidateLibrary();
        onSelect(data.media as MediaLibraryItem);
        return;
      }

      const message =
        typeof data?.error === "string"
          ? data.error
          : typeof data === "string" && data.trim()
            ? data.trim()
            : "Something went wrong";
      setUploadError(message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file) void uploadFile(file);
  };

  const handleDragEnter = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!canCreate || isUploading) return;
    event.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (canCreate && !isUploading && event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragLeave = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!canCreate || isUploading) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);

    if (!canCreate || isUploading) return;

    const file = event.dataTransfer?.files?.[0];
    if (file) void uploadFile(file);
  };

  return (
    <Dialog open={isModalOpen} onOpenChange={handleClose}>
      <DialogContent
        className="bg-white text-black p-0 overflow-hidden max-w-4xl relative"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {canCreate && isDragging && (
          <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-white/80 text-sm font-medium">
            Drop image to upload
          </div>
        )}
        <DialogHeader>
          <div className="flex flex-col justify-center w-full py-4 px-6 gap-y-4">
            <DialogTitle className="flex justify-between text-xl  font-normal">
              Select a Media
            </DialogTitle>
            {canCreate && (
              <div className="flex flex-col items-center gap-y-2">
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={isUploading}
                  onChange={handleFileInput}
                />
                <Button
                  type="button"
                  className="max-w-40 self-center"
                  disabled={isUploading}
                  onClick={() => inputRef.current?.click()}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload />
                      Upload image
                    </>
                  )}
                </Button>
                {uploadError && (
                  <p
                    role="alert"
                    className="text-xs text-rose-600 text-center"
                  >
                    {uploadError}
                  </p>
                )}
              </div>
            )}
          </div>
          <Separator />
          <div className="flex flex-col gap-y-2 px-6">
            <span>Search Media</span>
            <Input
              type="search"
              aria-label="Search Media"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
            />
          </div>
        </DialogHeader>
        <ScrollArea className="max-h-100">
          {status === "pending" ? (
            <div
              role="status"
              className="flex h-full flex-col flex-1 justify-center items-center py-8"
            >
              <Loader2 className="h-7 w-7 text-zinc-500 animate-spin my-4" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Loading Media...
              </p>
            </div>
          ) : isInitialError ? (
            <div
              role="alert"
              className="flex h-full flex-col flex-1 justify-center items-center py-8"
            >
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Something went wrong
              </p>
            </div>
          ) : items.length === 0 ? (
            <div
              role="status"
              className="flex flex-col items-center justify-center gap-y-2 py-8 px-6 text-center"
            >
              <p className="text-sm font-medium">No Media found</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {hasSearch
                  ? "Try another search."
                  : "Upload a Media to get started."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center py-4 px-6 gap-y-4">
              {status === "error" && (
                <p
                  role="alert"
                  className="text-xs text-zinc-500 dark:text-zinc-400"
                >
                  Something went wrong
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-4">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Select ${item.name}`}
                    onClick={() => onSelect(item)}
                    className="relative w-64 rounded-md aspect-video overflow-hidden cursor-pointer hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 duration-500 transition-all text-left"
                  >
                    {item.type === MediaType.IMAGE && (
                      <Image
                        src={item.url}
                        alt={item.altText || item.name}
                        fill
                        sizes="35vw"
                        className="object-cover rounded-md"
                      />
                    )}
                    {item.type !== MediaType.IMAGE && (
                      <span className="flex h-full w-full items-center justify-center gap-x-2 bg-muted px-3 text-xs text-muted-foreground">
                        <File className="size-6 shrink-0" strokeWidth={1} />
                        <span className="truncate">{item.name}</span>
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={!hasNextPage || isFetchingNextPage}
                className="mt-4 mx-auto"
              >
                {isFetchingNextPage
                  ? "Loading more..."
                  : hasNextPage
                  ? "Load More"
                  : "Nothing more to load"}
              </Button>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
