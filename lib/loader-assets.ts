export type LoaderAsset = {
  filename: string
  label: string
  src: string
}

const loaderExtensionPattern = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i

export function isLoaderFilename(filename: string) {
  return (
    filename.length > 0 &&
    !filename.startsWith(".") &&
    !filename.includes("/") &&
    !filename.includes("\\") &&
    loaderExtensionPattern.test(filename)
  )
}

export function loaderImageSrc(filename: string) {
  return `/loaders/${encodeURIComponent(filename)}`
}
