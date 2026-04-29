import express from "express";
import cors from "cors";
import cron from "node-cron";
import dotenv from "dotenv";
import { supabase } from "./supabaseClient.js";
import { scrapeTikTokPublicProfile, extractUsernameFromUrl, fallbackCreator } from "./tiktokScraper.js";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json());

const toDb = (profileUrl, input, meta = {}) => ({
  profile_url: profileUrl,
  username: input.username,
  name: input.name,
  profile_image: input.profileImage,
  country: meta.country || "Ethiopia",
  city: meta.city || "",
  category: meta.category || "Entertainment and Music",
  niche: meta.niche || "General",
  language: meta.language || "Amharic",
  followers: input.followers || 0,
  total_likes: input.totalLikes || 0,
  video_count: input.videoCount || 0,
  avg_views: input.avgViews || 0,
  avg_likes: input.avgLikes || 0,
  engagement: input.engagement || 0,
  growth: input.growth || 0,
  confidence: input.confidence || 0,
  audience_quality_score: Math.min(100, Math.round((input.engagement || 0) * 6 + (input.confidence || 0) * 0.4)),
  campaign_fit_score: Math.min(100, Math.round((input.engagement || 0) * 5 + Math.min((input.followers || 0), 500000) / 10000)),
  data_source: input.scrapeStatus === "success" ? "scraper_sync" : "fallback_public_record",
  sync_mode: "auto_10_min",
  sync_status: input.scrapeStatus === "success" ? "synced" : "partial",
  scrape_status: input.scrapeStatus || "unknown",
  message: input.message || "",
  last_synced_at: new Date().toISOString(),
  next_sync_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  updated_at: new Date().toISOString()
});

const fromDb = (r) => ({
  id: r.id, profileUrl: r.profile_url, username: r.username, name: r.name, profileImage: r.profile_image,
  country: r.country, city: r.city, category: r.category, niche: r.niche, language: r.language,
  followers: Number(r.followers || 0), totalLikes: Number(r.total_likes || 0), videoCount: Number(r.video_count || 0),
  avgViews: Number(r.avg_views || 0), avgLikes: Number(r.avg_likes || 0), engagement: Number(r.engagement || 0),
  growth: Number(r.growth || 0), confidence: Number(r.confidence || 0),
  audienceQualityScore: Number(r.audience_quality_score || 0), campaignFitScore: Number(r.campaign_fit_score || 0),
  dataSource: r.data_source, syncMode: r.sync_mode, syncStatus: r.sync_status,
  contactStatus: r.contact_status, contactEmail: r.contact_email, contactPhone: r.contact_phone,
  message: r.message, lastSyncedAt: r.last_synced_at, nextSyncAt: r.next_sync_at
});

async function log({ creatorId=null, username="", type, status, message }) {
  await supabase.from("sync_logs").insert({ creator_id: creatorId, username, type, status, message });
}
async function history(creatorId, d) {
  await supabase.from("creator_metric_history").insert({
    creator_id: creatorId, followers: d.followers || 0, total_likes: d.totalLikes || 0,
    video_count: d.videoCount || 0, avg_views: d.avgViews || 0, avg_likes: d.avgLikes || 0, engagement: d.engagement || 0
  });
}
async function syncRow(row, type="manual_sync") {
  let scraped;
  try { scraped = await scrapeTikTokPublicProfile(row.profile_url); }
  catch(e) { scraped = fallbackCreator(row.profile_url, e.message); }
  const payload = toDb(row.profile_url, scraped, { country: row.country, city: row.city, category: row.category, niche: row.niche, language: row.language });
  const { data, error } = await supabase.from("creators").update(payload).eq("id", row.id).select().single();
  if (error) throw error;
  await history(row.id, scraped);
  await log({ creatorId: row.id, username: data.username, type, status: data.sync_status, message: scraped.message || "Synced" });
  return fromDb(data);
}

app.get("/", (req,res)=>res.json({ service:"AfriCreator IQ V7 Backend", status:"running", cron:"10 minutes" }));

app.post("/api/import-tiktok", async (req,res)=>{
  const { profileUrl, country="Ethiopia", city="", category="Entertainment and Music", niche="General", language="Amharic" } = req.body || {};
  if (!profileUrl) return res.status(400).json({ success:false, message:"profileUrl is required" });
  if (!extractUsernameFromUrl(profileUrl)) return res.status(400).json({ success:false, message:"Invalid TikTok profile URL" });
  let scraped;
  try { scraped = await scrapeTikTokPublicProfile(profileUrl); }
  catch(e) { scraped = fallbackCreator(profileUrl, e.message); }
  const payload = toDb(profileUrl, scraped, { country, city, category, niche, language });
  const { data, error } = await supabase.from("creators").upsert(payload, { onConflict:"profile_url" }).select().single();
  if (error) return res.status(500).json({ success:false, error:error.message });
  await history(data.id, scraped);
  await log({ creatorId:data.id, username:data.username, type:"import_tiktok", status:data.sync_status, message:scraped.message || "Imported" });
  res.json({ success:true, creator:fromDb(data) });
});

app.get("/api/creators", async (req,res)=>{
  const { data, error } = await supabase.from("creators").select("*").order("updated_at", { ascending:false });
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, creators:data.map(fromDb) });
});
app.get("/api/logs", async (req,res)=>{
  const { data, error } = await supabase.from("sync_logs").select("*").order("created_at", { ascending:false }).limit(100);
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, logs:data });
});
app.get("/api/history/:creatorId", async (req,res)=>{
  const { data, error } = await supabase.from("creator_metric_history").select("*").eq("creator_id", req.params.creatorId).order("captured_at", { ascending:false }).limit(50);
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, history:data });
});
app.post("/api/sync/:id", async (req,res)=>{
  const { data: row, error } = await supabase.from("creators").select("*").eq("id", req.params.id).single();
  if (error || !row) return res.status(404).json({ success:false, message:"Creator not found" });
  const creator = await syncRow(row, "manual_sync");
  res.json({ success:true, creator });
});
app.post("/api/sync-all", async (req,res)=>{
  const { data: rows, error } = await supabase.from("creators").select("*").eq("sync_mode", "auto_10_min");
  if (error) return res.status(500).json({ success:false, error:error.message });
  const results = [];
  for (const row of rows || []) {
    try { const c = await syncRow(row, "bulk_sync"); results.push({ username:c.username, status:c.syncStatus }); }
    catch(e) { results.push({ username:row.username, status:"failed", error:e.message }); }
  }
  res.json({ success:true, results });
});

app.post("/api/campaigns", async (req,res)=>{
  const { data, error } = await supabase.from("campaigns").insert(req.body).select().single();
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, campaign:data });
});
app.get("/api/campaigns", async (req,res)=>{
  const { data, error } = await supabase.from("campaigns").select("*").order("created_at", { ascending:false });
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, campaigns:data });
});
app.post("/api/trends", async (req,res)=>{
  const { data, error } = await supabase.from("trends").insert(req.body).select().single();
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, trend:data });
});
app.get("/api/trends", async (req,res)=>{
  const { data, error } = await supabase.from("trends").select("*").order("created_at", { ascending:false });
  if (error) return res.status(500).json({ success:false, error:error.message });
  res.json({ success:true, trends:data });
});

cron.schedule("*/10 * * * *", async ()=>{
  const { data: rows } = await supabase.from("creators").select("*").eq("sync_mode", "auto_10_min");
  for (const row of rows || []) {
    try { await syncRow(row, "scheduled_10_min_sync"); }
    catch(e) { await log({ creatorId:row.id, username:row.username, type:"scheduled_10_min_sync", status:"failed", message:e.message }); }
  }
});

app.listen(PORT, ()=>console.log(`AfriCreator V7 backend running on ${PORT}`));
