// reader:   article text extracted server-side, rendered in our own styling
// iframe:   not an article, but the site allows being framed
// fallback: neither works — show title + QR to open on a phone
export type LinkPreviewMode = 'reader' | 'iframe' | 'fallback'

export interface LinkPreview {
  url: string
  mode: LinkPreviewMode
  title: string
  siteName: string
  byline: string | null
  // og:image, only set in reader mode when the extracted article has no images
  leadImage: string | null
  contentHtml: string | null
  qrSvg: string
}
