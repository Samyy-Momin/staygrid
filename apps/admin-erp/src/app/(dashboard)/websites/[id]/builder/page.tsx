"use client";

import { use, useMemo, useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  Globe,
  HelpCircle,
  Laptop,
  Layers,
  MessageCircle,
  MessageSquare,
  Palette,
  Phone,
  Plus,
  Save,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge, siteUrl } from "@/components/website-ui";

type WebsiteData = {
  id: string;
  subdomain: string;
  customDomain: string | null;
  status: "DRAFT" | "ACTIVE" | "SUSPENDED";
  tagline: string | null;
  about: string | null;
  usps: string[];
  whatsappNumber: string | null;
  farmhouse: {
    id: string;
    title: string;
    photos: string[];
    price12Hours: number;
    price24Hours: number;
    capacity: number;
    city: string | null;
    state: string | null;
    streetAddress: string | null;
    roomCount: number;
    acRoomCount: number;
    hasPool: boolean;
    poolType: string | null;
    hasTurf: boolean;
    hasGardenArea: boolean;
    hasWifi: boolean;
    hasKitchen: boolean;
    avgRating: number;
    reviewCount: number;
    contactNumbers: string[];
    owner?: { name: string; phone: string | null };
  };
};

export default function WebsiteBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<"content" | "usps" | "contact" | "settings">("content");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const { data: site, isLoading, isError } = useQuery<WebsiteData>({
    queryKey: ["website-builder", id],
    queryFn: async () => (await api.get(`/websites/${id}`)).data,
  });

  const [form, setForm] = useState({
    tagline: "",
    about: "",
    usps: ["Big private pool", "Lawn for 100 guests", "Free parking"],
    whatsappNumber: "",
    subdomain: "",
    customDomain: "",
    status: "DRAFT" as "DRAFT" | "ACTIVE" | "SUSPENDED",
  });

  useEffect(() => {
    if (site) {
      setForm({
        tagline: site.tagline || "",
        about: site.about || "",
        usps: site.usps?.length ? site.usps : ["Big private pool", "Lawn for 100 guests", "Free parking"],
        whatsappNumber: site.whatsappNumber || "",
        subdomain: site.subdomain || "",
        customDomain: site.customDomain || "",
        status: site.status || "DRAFT",
      });
    }
  }, [site]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      // 1. Update content (tagline, about, usps, whatsapp)
      await api.patch(`/websites/${id}/content`, {
        tagline: form.tagline,
        about: form.about,
        usps: form.usps.filter((u) => u.trim()),
        whatsappNumber: form.whatsappNumber,
      });

      // 2. Update subdomain/settings if admin
      try {
        await api.patch(`/websites/${id}`, {
          subdomain: form.subdomain,
          customDomain: form.customDomain.trim() || null,
          status: form.status,
        });
      } catch (e) {
        // Ignored if user is owner without admin rights
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["website-builder", id] });
      qc.invalidateQueries({ queryKey: ["websites"] });
      qc.invalidateQueries({ queryKey: ["my-websites"] });
      setSaveSuccess(true);
      setErrorMsg("");
      setTimeout(() => setSaveSuccess(false), 3000);
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.message || "Failed to save website changes.");
    },
  });

  if (isLoading) {
    return (
      <div className="h-[80vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-4 border-accent-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-muted">Loading Visual Website Builder...</p>
      </div>
    );
  }

  if (isError || !site) {
    return (
      <div className="p-8 max-w-lg mx-auto text-center space-y-4">
        <p className="text-danger font-semibold">Could not load website details.</p>
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Go Back
        </Button>
      </div>
    );
  }

  const f = site.farmhouse;
  const liveUrl = siteUrl(site as any);

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col -m-6 bg-surface overflow-hidden">
      {/* Top Builder Navigation Bar */}
      <header className="h-14 bg-surface border-b border-border px-4 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()} className="h-9 px-2">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
          </Button>
          <div className="h-4 w-px bg-border hidden sm:block" />
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-accent-primary/10 text-accent-primary flex items-center justify-center">
              <Palette className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-sm text-primary truncate max-w-[200px] sm:max-w-xs">
              {f.title} Website
            </span>
            <StatusBadge status={form.status} />
          </div>
        </div>

        {/* Viewport switchers */}
        <div className="hidden md:flex items-center bg-surface border border-border rounded-xl p-1 gap-1">
          <button
            onClick={() => setViewport("desktop")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              viewport === "desktop"
                ? "bg-accent-primary text-white shadow-sm"
                : "text-muted hover:text-primary"
            }`}
          >
            <Laptop className="w-3.5 h-3.5" /> Desktop
          </button>
          <button
            onClick={() => setViewport("mobile")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              viewport === "mobile"
                ? "bg-accent-primary text-white shadow-sm"
                : "text-muted hover:text-primary"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> Mobile
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-muted hover:text-accent-primary flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-surface border border-transparent hover:border-border transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open Live</span>
          </a>

          <Button
            size="sm"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className={`h-9 font-semibold text-xs transition ${
              saveSuccess ? "bg-emerald-600 hover:bg-emerald-600 text-white" : "bg-accent-primary text-white"
            }`}
          >
            {saveMutation.isPending ? (
              "Saving..."
            ) : saveSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 mr-1" /> Saved!
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 mr-1" /> Save & Publish
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Main Split Layout: Left CMS Panel (Elementor/Strapi) + Right Live Preview */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT COLUMN: Strapi / Elementor Style CMS Sidebar */}
        <aside className="w-full sm:w-[420px] lg:w-[460px] border-r border-border bg-surface flex flex-col shrink-0 overflow-y-auto">
          {/* CMS Tabs */}
          <div className="p-3 border-b border-border bg-surface sticky top-0 z-10 grid grid-cols-4 gap-1 text-xs font-bold">
            <button
              onClick={() => setActiveTab("content")}
              className={`py-2 rounded-lg text-center transition ${
                activeTab === "content" ? "bg-accent-primary/10 text-accent-primary" : "text-muted hover:text-primary"
              }`}
            >
              Hero & Text
            </button>
            <button
              onClick={() => setActiveTab("usps")}
              className={`py-2 rounded-lg text-center transition ${
                activeTab === "usps" ? "bg-accent-primary/10 text-accent-primary" : "text-muted hover:text-primary"
              }`}
            >
              Highlights
            </button>
            <button
              onClick={() => setActiveTab("contact")}
              className={`py-2 rounded-lg text-center transition ${
                activeTab === "contact" ? "bg-accent-primary/10 text-accent-primary" : "text-muted hover:text-primary"
              }`}
            >
              WhatsApp
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`py-2 rounded-lg text-center transition ${
                activeTab === "settings" ? "bg-accent-primary/10 text-accent-primary" : "text-muted hover:text-primary"
              }`}
            >
              Domain
            </button>
          </div>

          <div className="p-5 space-y-6 flex-1">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs font-semibold text-danger">
                {errorMsg}
              </div>
            )}

            {/* TAB 1: HERO & ABOUT */}
            {activeTab === "content" && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" /> Catchy Headline / Tagline
                  </h3>
                  <p className="text-xs text-muted">
                    This appears in large bold font right below the farmhouse title on the hero banner.
                  </p>
                  <Input
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    placeholder="e.g. Luxury Private Pool Villa for Family Getaways"
                    maxLength={120}
                    className="text-xs"
                  />
                  <div className="text-[11px] text-muted text-right">{form.tagline.length}/120</div>
                </div>

                <div className="space-y-1 pt-2 border-t border-border">
                  <h3 className="text-sm font-bold text-primary">About Your Farmhouse</h3>
                  <p className="text-xs text-muted">
                    Tell guests what makes your farmhouse special, peaceful vibes, nature surroundings, etc.
                  </p>
                  <textarea
                    value={form.about}
                    onChange={(e) => setForm({ ...form, about: e.target.value })}
                    placeholder="Describe the property, bedrooms, garden, and amenities..."
                    rows={5}
                    maxLength={1500}
                    className="w-full p-3 bg-surface border border-border rounded-xl text-xs font-medium text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                  />
                  <div className="text-[11px] text-muted text-right">{form.about.length}/1500</div>
                </div>

                <div className="p-4 rounded-xl bg-surface border border-border space-y-2">
                  <span className="text-xs font-bold text-primary block">Synchronized Farmhouse Data</span>
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted">
                    <div>Price (12h): ₹{f.price12Hours.toLocaleString("en-IN")}</div>
                    <div>Price (24h): ₹{f.price24Hours.toLocaleString("en-IN")}</div>
                    <div>Capacity: {f.capacity} Guests</div>
                    <div>Rooms: {f.roomCount} ({f.acRoomCount} AC)</div>
                  </div>
                  <p className="text-[11px] text-muted italic">
                    To change prices or capacity, edit the farmhouse listing under Farmhouses.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 2: HIGHLIGHTS & USPS */}
            {activeTab === "usps" && (
              <div className="space-y-4 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-primary">Highlights & USPs ("Why guests love it")</h3>
                  <p className="text-xs text-muted">
                    Add up to 6 key highlights that convince guests to book instantly.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {form.usps.map((usp, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="w-5 text-xs font-bold text-muted text-center">{index + 1}.</span>
                      <Input
                        value={usp}
                        onChange={(e) => {
                          const updated = [...form.usps];
                          updated[index] = e.target.value;
                          setForm({ ...form, usps: updated });
                        }}
                        placeholder="e.g. Huge 30ft Swimming Pool"
                        className="text-xs flex-1"
                      />
                      {form.usps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, usps: form.usps.filter((_, i) => i !== index) })}
                          className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {form.usps.length < 8 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full text-xs font-semibold"
                    onClick={() => setForm({ ...form, usps: [...form.usps, ""] })}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Another Highlight
                  </Button>
                )}
              </div>
            )}

            {/* TAB 3: CONTACT & WHATSAPP */}
            {activeTab === "contact" && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-emerald-600" /> WhatsApp Direct Booking Button
                  </h3>
                  <p className="text-xs text-muted">
                    When visitors click "WhatsApp Us", they will be directed to this phone number with the farmhouse details pre-filled.
                  </p>
                  <Input
                    value={form.whatsappNumber}
                    onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value.replace(/[^\d+]/g, "") })}
                    placeholder="e.g. 9820098200"
                    maxLength={14}
                    className="text-xs font-mono"
                  />
                  <p className="text-[11px] text-muted">Enter 10-digit mobile number.</p>
                </div>

                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Direct Inquiry Link
                  </span>
                  <p className="text-xs text-muted">
                    Guests on your landing page can submit dates & guest count directly to your StayGrid enquiries inbox!
                  </p>
                </div>
              </div>
            )}

            {/* TAB 4: DOMAIN & STATUS SETTINGS */}
            {activeTab === "settings" && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-accent-primary" /> Subdomain (StayGrid URL)
                  </h3>
                  <Input
                    value={form.subdomain}
                    onChange={(e) => setForm({ ...form, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
                    className="text-xs font-mono"
                  />
                  <p className="text-xs text-muted">
                    Full URL: <span className="font-mono text-accent-primary">{form.subdomain}.{process.env.NEXT_PUBLIC_SITES_ROOT_DOMAIN || "staygridbhiwandi.com"}</span>
                  </p>
                </div>

                <div className="space-y-1 pt-2 border-t border-border">
                  <h3 className="text-sm font-bold text-primary">Custom Domain (Optional)</h3>
                  <p className="text-xs text-muted">
                    If the owner bought their own domain (e.g. <code>www.mishafarmhouse.com</code>), point a CNAME to StayGrid and enter it here.
                  </p>
                  <Input
                    value={form.customDomain}
                    onChange={(e) => setForm({ ...form, customDomain: e.target.value.toLowerCase().trim() })}
                    placeholder="www.mishafarmhouse.com"
                    className="text-xs font-mono"
                  />
                </div>

                <div className="space-y-1 pt-2 border-t border-border">
                  <h3 className="text-sm font-bold text-primary">Website Status</h3>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                    className="w-full p-2.5 bg-surface border border-border rounded-xl text-xs font-bold text-primary"
                  >
                    <option value="DRAFT">Draft (Only visible to you)</option>
                    <option value="ACTIVE">Live (Visible to public)</option>
                    <option value="SUSPENDED">Suspended / Paused</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: Real-Time Live Elementor-Style Preview Canvas */}
        <main className="flex-1 bg-surface flex flex-col items-center justify-start p-4 md:p-8 overflow-y-auto">
          <div
            className={`transition-all duration-300 w-full bg-white text-zinc-900 rounded-3xl shadow-2xl border border-border overflow-hidden ${
              viewport === "mobile" ? "max-w-[390px] border-[10px] border-zinc-900 rounded-[44px]" : "max-w-4xl"
            }`}
          >
            {/* Mock Landing Page Header */}
            <div className="bg-zinc-900 text-white px-5 py-3 flex items-center justify-between text-xs border-b border-zinc-800">
              <span className="font-bold tracking-tight">{f.title}</span>
              <div className="flex items-center gap-3 text-zinc-300 font-medium text-[11px]">
                <span>Photos</span>
                <span>Amenities</span>
                <span className="px-3 py-1 bg-white text-zinc-900 font-bold rounded-full">Book</span>
              </div>
            </div>

            {/* Hero Section */}
            <div className="relative h-72 sm:h-96 bg-zinc-900 text-white overflow-hidden">
              {f.photos?.[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={f.photos[0]}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-80"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-tr from-zinc-900 to-zinc-700 flex items-center justify-center text-zinc-400 text-xs">
                  No cover photo uploaded
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

              <div className="absolute inset-0 p-6 flex flex-col justify-end">
                {f.city && (
                  <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 mb-1">
                    📍 {f.city}, {f.state || "Maharashtra"}
                  </span>
                )}
                <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                  {f.title}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-200 mt-2 font-medium max-w-xl">
                  {form.tagline || "Private pool farmhouse for weekend stays and celebration parties."}
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-4 text-[11px] text-zinc-300">
                  <span className="bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-full font-semibold">
                    👥 Up to {f.capacity} Guests
                  </span>
                  <span className="bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-full font-semibold">
                    🛏️ {f.roomCount} Rooms ({f.acRoomCount} AC)
                  </span>
                  {f.hasPool && (
                    <span className="bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-full font-semibold">
                      🏊 Swimming Pool
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Price Strip */}
            <div className="p-4 sm:p-5 bg-zinc-50 border-b border-zinc-200 grid grid-cols-2 sm:grid-cols-3 gap-3 items-center">
              <div>
                <span className="text-[11px] text-zinc-500 font-medium block">12 Hours Slot</span>
                <span className="text-base sm:text-lg font-black text-zinc-900">
                  ₹{f.price12Hours.toLocaleString("en-IN")}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-zinc-500 font-medium block">24 Hours Slot</span>
                <span className="text-base sm:text-lg font-black text-zinc-900">
                  ₹{f.price24Hours.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1 flex justify-end">
                <button className="w-full sm:w-auto px-5 py-2.5 bg-zinc-900 text-white font-bold text-xs rounded-xl shadow-md">
                  Check Dates
                </button>
              </div>
            </div>

            {/* Highlights (USPs) Grid */}
            {form.usps.filter((u) => u.trim()).length > 0 && (
              <div className="p-6 border-b border-zinc-200">
                <h2 className="text-sm font-bold text-zinc-900 mb-3 uppercase tracking-wider text-xs">
                  ✨ Why Guests Love Staying Here
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {form.usps.filter((u) => u.trim()).map((usp, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-xs font-semibold text-zinc-800 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      {usp}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* About Section */}
            {form.about && (
              <div className="p-6 border-b border-zinc-200 space-y-2">
                <h2 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                  📖 About The Place
                </h2>
                <p className="text-xs text-zinc-600 leading-relaxed whitespace-pre-line">
                  {form.about}
                </p>
              </div>
            )}

            {/* Photo Strip */}
            {f.photos?.length > 1 && (
              <div className="p-6 border-b border-zinc-200 space-y-3">
                <h2 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                  📸 Photos ({f.photos.length})
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {f.photos.slice(1, 4).map((p, idx) => (
                    <div key={idx} className="aspect-video bg-zinc-100 rounded-xl overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p} alt="" className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Direct Booking & WhatsApp Callout */}
            <div className="p-6 bg-emerald-50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  Ready to book {f.title}?
                </h3>
                <p className="text-xs text-emerald-800">
                  Talk directly with the host on WhatsApp for immediate date blocking.
                </p>
              </div>
              <button className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm shrink-0">
                <MessageSquare className="w-4 h-4" /> WhatsApp {form.whatsappNumber || "Host"}
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
