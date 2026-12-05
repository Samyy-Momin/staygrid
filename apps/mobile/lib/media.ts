import { getFullImageUrl } from "./config";

const VIDEO_EXT = /\.(mp4|mov|m4v|webm|m3u8)(\?.*)?$/i;

export const isVideoUrl = (url?: string | null): boolean =>
  !!url && (VIDEO_EXT.test(url) || url.includes("/video/upload/"));

/**
 * A still image for any explore media item (reel or photo). An <Image> cannot
 * draw a video file, so we never hand it one. Order of preference:
 * 1. thumbnailUrl, when it is an image
 * 2. a Cloudinary poster frame of the video (free on-the-fly transform)
 * 3. the linked farmhouse's first photo
 * 4. null -> caller renders a branded gradient placeholder
 */
export function getMediaCover(media: any, fallbackPhoto?: string | null): string | null {
  const thumb = media?.thumbnailUrl;
  if (thumb && !isVideoUrl(thumb)) return getFullImageUrl(thumb);

  const src: string | undefined = media?.mediaUrl || thumb;
  if (src && !isVideoUrl(src)) return getFullImageUrl(src);

  if (src && src.includes("res.cloudinary.com") && src.includes("/video/upload/")) {
    // so_1 = frame at 1s, then swap the extension so Cloudinary returns a JPG.
    return src
      .replace("/video/upload/", "/video/upload/so_1,w_720,c_limit,q_auto/")
      .replace(VIDEO_EXT, ".jpg");
  }

  const farmPhoto = fallbackPhoto || media?.farmhouse?.photos?.[0];
  if (farmPhoto) return getFullImageUrl(farmPhoto);
  return null;
}
