/** How to play a video address: YouTube / Vimeo players (privacy-friendly), or the file itself. */
export function videoEmbed(url: string): { type: "file" | "iframe"; src: string } {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { type: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}?dnt=1` };
  return { type: "file", src: url };
}
