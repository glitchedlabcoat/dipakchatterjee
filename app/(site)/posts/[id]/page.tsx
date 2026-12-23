// app/(site)/posts/[id]/page.tsx
//
// Single post permalink. Async `params`, per the Next.js 15+ App Router
// convention already used across the admin edit pages in this project.
//
// A post's `links` (see types/domain.ts's PostLink) are split into:
//   - "embed" links: the first one whose URL matches a known provider
//     (see lib/embed.ts) is rendered as a live embed. An embed link
//     that doesn't match anything recognized is simply not rendered —
//     same as it always failing closed — and PostEmbed itself hides
//     silently if the iframe genuinely fails to load at runtime.
//   - "button" links: always render as plain call-to-actions below the
//     text, regardless of whether an embed is present.
//
// Adaptive layout:
//   - A working embed present: the embed sits beside the text (2-column
//     on desktop); any uploaded media/photos render full-width below.
//   - No working embed: uploaded media/photos sit beside the text
//     instead.
//   - Neither an embed nor uploaded media: the text renders full-width.
//
// Language (lib/content-language.ts): the headline and text carry the
// post's own language (Bengali unless an admin marked the post English),
// inside the English interface; "Back to Home", the date and the buttons
// stay English. A Bengali post's English headline, when an admin wrote
// one, sits under the headline marked lang="en"; without one nothing is
// shown.

import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { ExternalLink } from "lucide-react";
import { getPostById } from "@/lib/queries/posts";
import { getSiteSettings } from "@/lib/queries/settings";
import { plainTextSnippet } from "@/lib/page-descriptions";
import { postHeadline, postOpenGraph, siteSocial, UNTITLED_POST } from "@/lib/social-metadata";
import { englishHeadline, postLanguage } from "@/lib/content-language";
import type { PostLink, PostWithMedia } from "@/types/domain";
import MediaPlayer from "@/components/MediaPlayer";
import PostEmbed from "@/components/posts/PostEmbed";
import PostImageCarousel from "@/components/posts/PostImageCarousel";
import { getEmbedInfo, type EmbedInfo } from "@/lib/embed";
import { resolveFacebookUrl } from "@/lib/facebook-resolver";
import { formatPostDate } from "@/lib/post-date";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // getPostById (lib/queries/posts.ts) is itself wrapped in React's
  // `cache()`, so this and PostPage below (both called once per request
  // for the same id) already share a single call.
  const [post, settings] = await Promise.all([getPostById(id), getSiteSettings()]);
  if (!post) return {};

  // og:url = canonical, og:type article, the full headline, the post's
  // own text and image, its dates and its language (lib/social-metadata.ts).
  // <title> is the full headline too, followed by the layout's
  // " - {site title}"; search engines shorten it for display themselves.
  // The description is the start of the post's own text; with none, the
  // layout's site description stays.
  return {
    title: postHeadline(post.title),
    description: plainTextSnippet(post.body) || undefined,
    alternates: { canonical: `/posts/${id}` },
    openGraph: postOpenGraph(siteSocial(settings), post),
  };
}

function buttonLabel(link: PostLink) {
  if (link.label) return link.label;
  try {
    const host = new URL(link.url).hostname.replace(/^www\./, "");
    if (host === "facebook.com" || host === "fb.watch") return "View on Facebook";
  } catch {
    // Not a parseable URL — fall through to the generic label. Links
    // persist as-is regardless of format, per the admin link builder's
    // "no blocking validation" rule.
  }
  return "View Link";
}

// eagerFirst: the gallery sits beside the text, so its first image is
// visible on arrival and loads at once. Below an embed it stays lazy, like
// every other image after the first.
function MediaGallery({
  images,
  videos,
  intervalMs,
  eagerFirst = false,
}: {
  images: PostWithMedia["post_media"];
  videos: PostWithMedia["post_media"];
  intervalMs?: number;
  eagerFirst?: boolean;
}) {
  return (
    <div className="space-y-6">
      {images.length > 1 ? (
        <PostImageCarousel images={images} intervalMs={intervalMs} eagerFirst={eagerFirst} />
      ) : (
        images.map((media, i) => (
          <MediaPlayer
            key={media.id}
            kind={media.kind}
            src={media.public_url}
            loading={eagerFirst && i === 0 ? "eager" : "lazy"}
          />
        ))
      )}
      {videos.map((media) => (
        <MediaPlayer key={media.id} kind={media.kind} src={media.public_url} />
      ))}
    </div>
  );
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getPostById(id);

  if (!post) notFound();

  const typedPost = post;
  const lang = postLanguage(typedPost);
  const english = englishHeadline(typedPost);
  const links = (typedPost.links as unknown as PostLink[] | null) ?? [];
  const buttonLinks = links.filter((l) => l.type === "button");

  // The first embed-type link that resolves to a recognized provider
  // wins; any others (or an embed link that doesn't resolve) are
  // silently ignored rather than shown as an error.
  //
  // Facebook /share/ short-links are swapped for their canonical
  // permalink first (lib/facebook-resolver.ts) — Meta's embed plugins
  // can't play a short-link, and whether it's a video or a post can
  // only be told from the resolved URL. Non-Facebook URLs pass through
  // untouched, as does any short-link that fails to resolve.
  let embed: EmbedInfo | null = null;
  let embedSourceUrl: string | null = null;
  let embedShowText = true;
  for (const link of links) {
    if (link.type !== "embed") continue;
    const url = await resolveFacebookUrl(link.url);
    const info = getEmbedInfo(url);
    if (info) {
      embed = info;
      embedSourceUrl = url;
      embedShowText = link.showText ?? true;
      break;
    }
  }

  const images = typedPost.post_media.filter((m) => m.kind === "image");
  const videos = typedPost.post_media.filter((m) => m.kind === "video");
  const hasUploadedMedia = typedPost.post_media.length > 0;
  const slideshowMs = typedPost.slideshow_interval ? typedPost.slideshow_interval * 1000 : 0;

  const showEmbedBesideText = Boolean(embed);
  const showMediaBesideText = !showEmbedBesideText && hasUploadedMedia;
  const isSplitLayout = showMediaBesideText || showEmbedBesideText;
  const showMediaBelow = showEmbedBesideText && hasUploadedMedia;

  return (
    <main className="bg-paper-100 min-h-screen">
      <article className="max-w-6xl mx-auto px-5 md:px-8 py-12 md:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-primary)] hover:opacity-80 mb-8"
        >
          Back to Home
        </Link>

        <div className={isSplitLayout ? "grid lg:grid-cols-2 gap-8 lg:gap-12 items-start" : ""}>
          <div className={isSplitLayout ? "" : "max-w-2xl"}>
            <p className="text-xs text-ink-400 font-medium">
              {formatPostDate(typedPost.published_at, typedPost.show_published_time)}
            </p>
            {/* The "Update" placeholder of an untitled post is English, so it
                inherits the page's language instead of the post's. */}
            <h1
              lang={typedPost.title ? lang : undefined}
              className="font-display text-3xl md:text-4xl text-navy-900 leading-tight mt-2"
            >
              {typedPost.title || UNTITLED_POST}
            </h1>

            {english && (
              <p lang="en" className="font-display text-lg md:text-xl text-ink-600 leading-snug mt-3">
                {english}
              </p>
            )}

            {typedPost.body && (
              <div lang={lang} className="mt-8 max-w-none text-ink-600 leading-relaxed [&_p]:leading-relaxed [&_p]:mb-4">
                <ReactMarkdown>{typedPost.body}</ReactMarkdown>
              </div>
            )}

            {buttonLinks.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {buttonLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-[#1877F2] hover:bg-[#1665d8] px-4 py-2 rounded-md transition-colors"
                  >
                    {buttonLabel(link)}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {showEmbedBesideText && embed && embedSourceUrl && (
            <div>
              <PostEmbed embed={embed} sourceUrl={embedSourceUrl} showText={embedShowText} />
            </div>
          )}

          {showMediaBesideText && (
            <div>
              <MediaGallery images={images} videos={videos} intervalMs={slideshowMs} eagerFirst />
            </div>
          )}
        </div>
      </article>

      {showMediaBelow && (
        <section className="border-y border-[var(--theme-secondary)]/15 bg-[var(--theme-secondary)]/[0.04] py-12 md:py-16">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--theme-secondary)] mb-6">
              Media
            </p>

            <MediaGallery images={images} videos={videos} intervalMs={slideshowMs} />
          </div>
        </section>
      )}
    </main>
  );
}
