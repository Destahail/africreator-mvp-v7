export function extractUsernameFromUrl(profileUrl) {
  const text = String(profileUrl || "").trim();
  const match = text.match(/@([A-Za-z0-9._-]+)/);
  if (match) return `@${match[1]}`;
  if (text.startsWith("@")) return text;
  return "";
}

export function fallbackCreator(profileUrl, reason = "") {
  const username = extractUsernameFromUrl(profileUrl);
  const name = username ? username.replace("@", "").replace(/[._-]/g, " ") : "Unknown Creator";
  return {
    username,
    name,
    profileImage: `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(name)}`,
    followers: 0,
    totalLikes: 0,
    videoCount: 0,
    avgViews: 0,
    avgLikes: 0,
    engagement: 0,
    growth: 0,
    confidence: 35,
    scrapeStatus: "fallback",
    message: reason || "Public extraction unavailable. Manual update needed."
  };
}

function extractByRegex(html, profileUrl) {
  const username = extractUsernameFromUrl(profileUrl);
  const clean = (value) => value ? value.replaceAll("\\u002F", "/").replaceAll("\\/", "/") : "";
  const avatar = html.match(/"avatarLarger":"(.*?)"/)?.[1] || html.match(/"avatarMedium":"(.*?)"/)?.[1] || html.match(/"avatarThumb":"(.*?)"/)?.[1] || "";
  const nickname = html.match(/"nickname":"(.*?)"/)?.[1] || username.replace("@", "");
  const followers = html.match(/"followerCount":(\d+)/)?.[1] || html.match(/"followers":(\d+)/)?.[1] || 0;
  const totalLikes = html.match(/"heartCount":(\d+)/)?.[1] || html.match(/"likesCount":(\d+)/)?.[1] || html.match(/"diggCount":(\d+)/)?.[1] || 0;
  const videoCount = html.match(/"videoCount":(\d+)/)?.[1] || 0;
  return { username, name: nickname, profileImage: clean(avatar), followers: Number(followers), totalLikes: Number(totalLikes), videoCount: Number(videoCount) };
}

export async function scrapeTikTokPublicProfile(profileUrl) {
  const username = extractUsernameFromUrl(profileUrl);
  if (!username) throw new Error("Invalid TikTok URL. Use https://www.tiktok.com/@username");

  const response = await fetch(profileUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    }
  });

  if (!response.ok) throw new Error(`TikTok request failed with status ${response.status}`);
  const html = await response.text();
  if (!html || html.length < 1000) throw new Error("TikTok returned blocked/empty HTML");

  const extracted = extractByRegex(html, profileUrl);
  const hasUsefulData = extracted.followers > 0 || extracted.totalLikes > 0 || extracted.videoCount > 0 || extracted.profileImage;
  if (!hasUsefulData) return { ...fallbackCreator(profileUrl, "TikTok loaded but public metrics were not found."), scrapeStatus: "partial" };

  const avgLikes = extracted.videoCount > 0 ? Math.round(extracted.totalLikes / extracted.videoCount) : 0;
  const engagement = extracted.followers > 0 ? Number(((avgLikes / extracted.followers) * 100).toFixed(2)) : 0;

  return {
    ...extracted,
    profileImage: extracted.profileImage || fallbackCreator(profileUrl).profileImage,
    avgViews: 0,
    avgLikes,
    engagement,
    growth: 0,
    confidence: 70,
    scrapeStatus: "success",
    message: "Public TikTok profile data extracted"
  };
}
