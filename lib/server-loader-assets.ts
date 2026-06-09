import "server-only"

import { readdir } from "node:fs/promises"
import path from "node:path"

import {
  isLoaderFilename,
  loaderImageSrc,
  type LoaderAsset,
} from "@/lib/loader-assets"

function loaderLabel(filename: string) {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export async function getLoaderAssets(): Promise<LoaderAsset[]> {
  try {
    const entries = await readdir(
      path.join(process.cwd(), "public", "loaders"),
      {
        withFileTypes: true,
      }
    )

    return entries
      .filter((entry) => entry.isFile() && isLoaderFilename(entry.name))
      .map((entry) => ({
        filename: entry.name,
        label: loaderLabel(entry.name) || entry.name,
        src: loaderImageSrc(entry.name),
      }))
      .sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
      )
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return []
    }

    throw error
  }
}
