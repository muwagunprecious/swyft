"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";

const formatNaira = (amount: number) => {
  return "₦" + Math.round(amount).toLocaleString();
};

export default function OrganizerAwardsPage() {
  const [awards, setAwards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Multi-step Create Award Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Step 1 Fields: Basic Info & Price
  const [title, setTitle] = useState("");
  const [pricePerVote, setPricePerVote] = useState("100");
  const [description, setDescription] = useState("");
  const [bannerBase64, setBannerBase64] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);

  // Step 2 Fields: Categories List
  const [categoryInputText, setCategoryInputText] = useState("");
  const [categoriesList, setCategoriesList] = useState<string[]>([
    "Leader of the Year",
    "Scholar of the Year",
    "Best Dressed",
  ]);

  // Step 3 Fields: Created Award Result & Nomination Link
  const [createdAward, setCreatedAward] = useState<any>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ show: boolean; message: string; type: "success" | "error" }>({
    show: false,
    message: "",
    type: "success",
  });

  const triggerToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 4000);
  };

  const fetchAwards = async () => {
    try {
      setLoading(true);
      const res = await api.get("/awards/organizer");
      setAwards(res.data || []);
    } catch (err: any) {
      console.error("Failed to load awards:", err);
      setError(err.response?.data?.message || "Failed to load award competitions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAwards();
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setFormError("Banner image must be under 10MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvt) => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1200;
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.82);
          setBannerBase64(compressed);
          setBannerPreview(compressed);
        } else {
          setBannerBase64(uploadEvt.target?.result as string);
          setBannerPreview(uploadEvt.target?.result as string);
        }
      };
      img.src = uploadEvt.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Add category to list
  const handleAddCategory = () => {
    const trimmed = categoryInputText.trim();
    if (!trimmed) return;
    if (categoriesList.includes(trimmed)) {
      setFormError(`"${trimmed}" is already added.`);
      return;
    }
    setCategoriesList([...categoriesList, trimmed]);
    setCategoryInputText("");
    setFormError("");
  };

  const handleRemoveCategory = (catToRemove: string) => {
    setCategoriesList(categoriesList.filter((c) => c !== catToRemove));
  };

  const handleAddQuickCategory = (name: string) => {
    if (!categoriesList.includes(name)) {
      setCategoriesList([...categoriesList, name]);
    }
  };

  // Step 1 -> Step 2
  const handleGoToStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter the title of your award competition.");
      return;
    }
    const priceNum = parseFloat(pricePerVote);
    if (isNaN(priceNum) || priceNum <= 0) {
      setFormError("Please enter a valid price per vote.");
      return;
    }
    setFormError("");
    setCreateStep(2);
  };

  // Step 2 -> Finish (Step 3)
  const handleFinishCreate = async () => {
    if (categoriesList.length === 0) {
      setFormError("Please add at least one category for contestants.");
      return;
    }

    setIsSubmitting(true);
    setFormError("");

    try {
      const res = await api.post("/awards", {
        title: title.trim(),
        description: description.trim() || undefined,
        bannerUrl: bannerBase64 || undefined,
        pricePerVote: parseFloat(pricePerVote) || 100,
        initialCategories: categoriesList,
      });

      const newAward = res.data;
      setCreatedAward(newAward);
      setCreateStep(3);
      triggerToast("Award competition launched successfully!", "success");
      fetchAwards();
    } catch (err: any) {
      console.error("Create award error:", err);
      setFormError(err.response?.data?.message || "Failed to create award competition.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetCreateModal = () => {
    setIsCreateModalOpen(false);
    setCreateStep(1);
    setTitle("");
    setPricePerVote("100");
    setDescription("");
    setBannerBase64(null);
    setBannerPreview(null);
    setCategoriesList(["Leader of the Year", "Scholar of the Year", "Best Dressed"]);
    setCategoryInputText("");
    setCreatedAward(null);
    setFormError("");
    setCopiedLink(false);
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://swyft-ticket.name.ng";
  const nominationUrl = createdAward ? `${origin}/awards/${createdAward.slug}/nominate` : "";

  const handleCopyNominationLink = () => {
    if (!nominationUrl) return;
    navigator.clipboard.writeText(nominationUrl);
    setCopiedLink(true);
    triggerToast("Nomination link copied to clipboard!", "success");
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Quick suggestions for categories
  const categorySuggestions = [
    "Innovator of the Year",
    "Most Popular",
    "Entrepreneur of the Year",
    "Sports Person of the Year",
    "Creative of the Year",
  ];

  // Aggregated platform stats
  const totalCompetitions = awards.length;
  const totalVotesCast = awards.reduce((acc, a) => acc + (a.stats?.totalVotes || 0), 0);
  const totalRevenue = awards.reduce((acc, a) => acc + (a.stats?.totalRevenue || 0), 0);
  const totalPendingNom = awards.reduce((acc, a) => acc + (a.stats?.pendingNominations || 0), 0);

  return (
    <div className="space-y-8 pb-12">
      {/* Toast */}
      {toast.show && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-2xl transition-all ${
            toast.type === "success"
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border border-rose-500/30 text-rose-300"
          }`}
        >
          {toast.type === "success" ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#262626] pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.45 1-1 1H8v4h8v-4h-1c-.55 0-1-.45-1-1v-2.34" />
                <path d="M6 4h12a2 2 0 0 1 2 2v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V6a2 2 0 0 1 2-2Z" />
              </svg>
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#fafafa]">Swyft Awards</h1>
          </div>
          <p className="mt-1 text-xs text-[#9ca3af]">
            Create award competitions, share nomination links, and activate paid voting with zero hassle.
          </p>
        </div>

        <button
          onClick={() => {
            setFormError("");
            setCreateStep(1);
            setIsCreateModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#fafafa] px-5 py-2.5 text-xs font-semibold text-[#0a0a0a] shadow-sm transition hover:bg-white/90 active:scale-95 cursor-pointer"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Create Award
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Competitions</p>
          <p className="mt-2 text-2xl font-bold text-[#fafafa]">{totalCompetitions}</p>
          <p className="mt-1 text-[11px] text-[#737373]">Active campaigns</p>
        </div>
        <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Pending Nominations</p>
          <p className="mt-2 text-2xl font-bold text-amber-400">{totalPendingNom}</p>
          <p className="mt-1 text-[11px] text-[#737373]">Awaiting your approval</p>
        </div>
        <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Total Votes</p>
          <p className="mt-2 text-2xl font-bold text-[#fafafa]">{totalVotesCast.toLocaleString()}</p>
          <p className="mt-1 text-[11px] text-[#737373]">Verified ballots cast</p>
        </div>
        <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Voting Revenue</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">{formatNaira(totalRevenue)}</p>
          <p className="mt-1 text-[11px] text-[#737373]">Synced to your wallet</p>
        </div>
      </div>

      {/* Awards List */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#9ca3af]">Your Competitions</h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl border border-[#262626] bg-[#141414]" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-900/30 bg-rose-950/10 p-6 text-center text-sm text-rose-400">
            {error}
          </div>
        ) : awards.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#262626] bg-[#0f0f0f] py-16 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#171717] border border-[#262626] text-[#737373] mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.45 1-1 1H8v4h8v-4h-1c-.55 0-1-.45-1-1v-2.34" />
                <path d="M6 4h12a2 2 0 0 1 2 2v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V6a2 2 0 0 1 2-2Z" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-[#fafafa]">No award competitions yet</h3>
            <p className="mt-1 max-w-sm text-xs text-[#9ca3af]">
              Create an award in 2 simple steps, get your nomination link, and start receiving candidates!
            </p>
            <button
              onClick={() => {
                setFormError("");
                setCreateStep(1);
                setIsCreateModalOpen(true);
              }}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#fafafa] px-5 py-2.5 text-xs font-semibold text-[#0a0a0a] shadow-sm transition hover:bg-white/90 cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Create Award
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {awards.map((award) => {
              const nomOpen = award.nominationStatus === "OPEN";
              const voteActive = award.votingStatus === "ACTIVE";

              return (
                <div
                  key={award.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#262626] bg-[#121212] transition hover:border-[#383838]"
                >
                  {/* Banner image */}
                  <div className="relative h-36 w-full overflow-hidden bg-[#1c1c1c]">
                    {award.bannerUrl ? (
                      <img
                        src={award.bannerUrl}
                        alt={award.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1a1a1a] to-[#0d0d0d] text-[#404040]">
                        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                          <path d="M4 22h16" />
                          <path d="M10 14.66V17c0 .55-.45 1-1 1H8v4h8v-4h-1c-.55 0-1-.45-1-1v-2.34" />
                          <path d="M6 4h12a2 2 0 0 1 2 2v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V6a2 2 0 0 1 2-2Z" />
                        </svg>
                      </div>
                    )}

                    {/* Status Pills */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                          nomOpen
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-neutral-800/80 text-neutral-400 border border-neutral-700"
                        }`}
                      >
                        Nomination: {award.nominationStatus}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                          voteActive
                            ? "bg-blue-500/20 text-blue-300 border border-blue-500/40"
                            : award.votingStatus === "PAUSED"
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                            : "bg-neutral-800/80 text-neutral-400 border border-neutral-700"
                        }`}
                      >
                        Voting: {award.votingStatus}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="text-base font-bold text-[#fafafa] line-clamp-1">{award.title}</h3>
                      <p className="mt-1 text-xs text-[#9ca3af] line-clamp-2">
                        {award.description || "No description provided."}
                      </p>

                      {/* Stat summary */}
                      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#262626] pt-3 text-center">
                        <div>
                          <p className="text-[10px] text-[#737373]">Categories</p>
                          <p className="mt-0.5 text-xs font-semibold text-[#fafafa]">{award.stats?.totalCategories || 0}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#737373]">Nominees</p>
                          <p className="mt-0.5 text-xs font-semibold text-[#fafafa]">{award.stats?.approvedNominees || 0}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#737373]">Votes</p>
                          <p className="mt-0.5 text-xs font-semibold text-emerald-400">{award.stats?.totalVotes || 0}</p>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div className="mt-5 flex items-center justify-between border-t border-[#262626] pt-3">
                      <div>
                        <span className="text-[10px] text-[#737373]">Cost per vote</span>
                        <p className="text-xs font-bold text-[#fafafa]">₦{award.pricePerVote || 100}</p>
                      </div>

                      <Link
                        href={`/organizer/awards/${award.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1e1e1e] border border-[#333333] px-3.5 py-1.5 text-xs font-medium text-[#fafafa] transition hover:bg-[#fafafa] hover:text-[#0a0a0a]"
                      >
                        Manage
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M5 12h14" />
                          <path d="m12 5 7 7-7 7" />
                        </svg>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── SIMPLE POP-UP MODAL (STEP 1: INFO & PRICE -> STEP 2: CATEGORIES -> STEP 3: LINK) ── */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[#262626] bg-[#171717] p-6 sm:p-7 shadow-2xl text-[#F5F5F5]">
            
            {/* Close button */}
            <button
              onClick={resetCreateModal}
              className="absolute top-5 right-5 flex h-7 w-7 items-center justify-center rounded-full border border-[#262626] bg-[#101010] text-[#A1A1AA] hover:text-white transition cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            {/* Step Indicators */}
            {createStep < 3 && (
              <div className="flex items-center gap-2 mb-4">
                <div className={`h-1.5 flex-1 rounded-full transition-all ${createStep >= 1 ? "bg-[#D6AE58]" : "bg-[#262626]"}`} />
                <div className={`h-1.5 flex-1 rounded-full transition-all ${createStep >= 2 ? "bg-[#D6AE58]" : "bg-[#262626]"}`} />
              </div>
            )}

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-900/40 bg-rose-950/20 p-3 text-xs text-rose-300">
                {formError}
              </div>
            )}

            {/* ── STEP 1: AWARD BASICS & PRICE PER VOTE ── */}
            {createStep === 1 && (
              <form onSubmit={handleGoToStep2} className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    🏆
                  </span>
                  <div>
                    <h3 className="text-base font-bold">Step 1: Award Details & Price</h3>
                    <p className="text-xs text-[#9ca3af]">Enter competition name and set how much a vote costs</p>
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                    Award Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Faculty of Law Awards 2026"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#262626] bg-[#171717] px-4 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none transition"
                  />
                </div>

                {/* Price per Vote */}
                <div>
                  <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                    Price Per Vote (₦) <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-xs text-[#737373]">₦</span>
                    <input
                      type="number"
                      required
                      min={10}
                      step={10}
                      placeholder="100"
                      value={pricePerVote}
                      onChange={(e) => setPricePerVote(e.target.value)}
                      className="w-full rounded-xl border border-[#262626] bg-[#171717] pl-8 pr-4 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none transition font-semibold"
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-[#737373]">
                    Voters pay this amount per vote (e.g. 10 votes = ₦{((parseFloat(pricePerVote) || 100) * 10).toLocaleString()})
                  </p>
                </div>

                {/* Optional Banner Image */}
                <div>
                  <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                    Banner Photo (Optional)
                  </label>
                  <div className="relative flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#333] bg-[#171717] p-3 text-center hover:border-[#555] transition">
                    {bannerPreview ? (
                      <div className="relative w-full h-24 rounded-xl overflow-hidden group">
                        <img src={bannerPreview} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setBannerBase64(null);
                            setBannerPreview(null);
                          }}
                          className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white text-xs"
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center gap-2 cursor-pointer py-1.5 text-xs text-[#9ca3af] hover:text-white">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <polyline points="21 15 16 10 5 21" />
                        </svg>
                        <span>Click to upload image</span>
                        <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                      </label>
                    )}
                  </div>
                </div>

                {/* Next Button */}
                <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#262626]">
                  <button
                    type="button"
                    onClick={resetCreateModal}
                    className="rounded-full px-4 py-2 text-xs font-semibold text-[#9ca3af] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-full bg-[#fafafa] px-6 py-2.5 text-xs font-bold text-[#0a0a0a] hover:bg-white/90 active:scale-95 transition cursor-pointer"
                  >
                    Next: Add Categories →
                  </button>
                </div>
              </form>
            )}

            {/* ── STEP 2: ADD CATEGORIES ── */}
            {createStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    📂
                  </span>
                  <div>
                    <h3 className="text-base font-bold">Step 2: Add Award Categories</h3>
                    <p className="text-xs text-[#9ca3af]">Add categories for people to nominate and vote in</p>
                  </div>
                </div>

                {/* Input with Add button */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Type category (e.g. Best Dressed)..."
                    value={categoryInputText}
                    onChange={(e) => setCategoryInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    className="flex-1 rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="rounded-xl bg-[#262626] hover:bg-[#333] px-4 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {/* Added Categories Chips */}
                <div>
                  <div className="flex items-center justify-between text-xs text-[#9ca3af] mb-2">
                    <span>Added Categories ({categoriesList.length}):</span>
                    {categoriesList.length === 0 && <span className="text-amber-400">Add at least one</span>}
                  </div>

                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-3 rounded-2xl border border-[#262626] bg-[#171717]">
                    {categoriesList.length === 0 ? (
                      <p className="text-xs text-[#737373] italic">No categories yet. Type above or click suggestions below.</p>
                    ) : (
                      categoriesList.map((cat, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] border border-[#333] px-3 py-1 text-xs text-[#fafafa]"
                        >
                          {cat}
                          <button
                            type="button"
                            onClick={() => handleRemoveCategory(cat)}
                            className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-rose-500/20 hover:text-rose-400 text-[#737373] text-xs transition"
                          >
                            ×
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {/* Quick suggestions */}
                <div>
                  <p className="text-[10px] uppercase font-bold text-[#737373] tracking-wider mb-1.5">
                    Quick Suggestions:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {categorySuggestions.map((sug) => {
                      const alreadyAdded = categoriesList.includes(sug);
                      return (
                        <button
                          key={sug}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => handleAddQuickCategory(sug)}
                          className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                            alreadyAdded
                              ? "bg-[#181818] text-[#555] border border-transparent cursor-not-allowed"
                              : "bg-[#1c1c1c] border border-[#333] text-[#9ca3af] hover:text-white hover:border-[#555] cursor-pointer"
                          }`}
                        >
                          + {sug}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Navigation Buttons */}
                <div className="pt-3 flex items-center justify-between border-t border-[#262626]">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError("");
                      setCreateStep(1);
                    }}
                    className="rounded-full px-4 py-2 text-xs font-semibold text-[#9ca3af] hover:text-white"
                  >
                    ← Back
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting || categoriesList.length === 0}
                    onClick={handleFinishCreate}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-2.5 text-xs font-bold text-black hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer shadow-lg"
                  >
                    {isSubmitting ? "Creating Award..." : "Finish & Get Nomination Link 🎉"}
                  </button>
                </div>
              </div>
            )}

            {/* ── STEP 3: INSTANT SUCCESS & SHARE NOMINATION LINK (REDESIGNED) ── */}
            {createStep === 3 && createdAward && (
              <div className="space-y-5 text-center animate-in zoom-in-95 duration-200">
                {/* Refined Gold Success Indicator */}
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-[#262626] to-[#171717] border border-[#D6AE58]/40 text-[#D6AE58] shadow-[0_0_30px_rgba(214,174,88,0.2)]">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                    <path d="M4 22h16" />
                    <path d="M10 14.66V17c0 .55-.45 1-1 1H8v4h8v-4h-1c-.55 0-1-.45-1-1v-2.34" />
                    <path d="M6 4h12a2 2 0 0 1 2 2v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V6a2 2 0 0 1 2-2Z" />
                  </svg>
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F5F5F5] font-['Space_Grotesk',sans-serif]">
                    Your Award is Ready!
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
                    Your competition has been created successfully and is ready for nominations.
                  </p>
                </div>

                {/* Dedicated Share-Link Card */}
                <div className="rounded-2xl border border-[#262626] bg-[#101010] p-4 text-left shadow-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-[#71717A] uppercase tracking-widest">
                      PUBLIC NOMINATION LINK
                    </span>
                    <span className="text-[10px] text-[#00D6A0] font-semibold flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#00D6A0]" />
                      Ready to Share
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 rounded-xl border border-[#262626] bg-[#090909] px-3.5 py-2.5 text-xs font-mono text-[#F5F5F5] truncate select-all">
                      {nominationUrl}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyNominationLink}
                      className={`rounded-xl px-4 py-2.5 text-xs font-bold transition-all duration-200 cursor-pointer flex-shrink-0 flex items-center gap-1.5 ${
                        copiedLink
                          ? "bg-[#00D6A0] text-black shadow-md"
                          : "bg-[#F5F5F5] hover:bg-white text-[#090909] shadow-sm"
                      }`}
                    >
                      {copiedLink ? (
                        <>
                          <span>Copied!</span>
                          <span>✓</span>
                        </>
                      ) : (
                        <span>Copy Link</span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Visual Timeline ("How It Works") */}
                <div className="rounded-2xl border border-[#262626] bg-[#101010] p-4 text-left">
                  <span className="block text-[10px] font-bold text-[#71717A] uppercase tracking-widest mb-3">
                    HOW IT WORKS
                  </span>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-[#262626] bg-[#171717] p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono font-bold text-[#D6AE58]">STEP 01</span>
                      </div>
                      <p className="text-xs font-bold text-[#F5F5F5]">Share your link</p>
                      <p className="text-[11px] text-[#A1A1AA] mt-1 leading-normal">
                        Share your nomination link on social channels.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#262626] bg-[#171717] p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono font-bold text-[#D6AE58]">STEP 02</span>
                      </div>
                      <p className="text-xs font-bold text-[#F5F5F5]">Collect nominees</p>
                      <p className="text-[11px] text-[#A1A1AA] mt-1 leading-normal">
                        Review candidate portraits and bios in workspace.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#262626] bg-[#171717] p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-mono font-bold text-[#D6AE58]">STEP 03</span>
                      </div>
                      <p className="text-xs font-bold text-[#F5F5F5]">Activate voting</p>
                      <p className="text-[11px] text-[#A1A1AA] mt-1 leading-normal">
                        Close nominations and let supporters vote for candidates.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions: Dominant Dashboard + Restrained WhatsApp */}
                <div className="pt-2 flex flex-col-reverse sm:flex-row gap-2.5">
                  <a
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                      `Nominate your candidates for ${createdAward.title}! Submit nominations here: ${nominationUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 rounded-full border border-[#262626] bg-[#171717] hover:bg-[#202020] hover:border-[#383838] py-3 text-xs font-semibold text-[#F5F5F5] transition text-center flex items-center justify-center gap-2"
                  >
                    <span>Share on WhatsApp</span>
                    <span>💬</span>
                  </a>

                  <Link
                    href={`/organizer/awards/${createdAward.id}`}
                    className="flex-1 rounded-full bg-[#F5F5F5] hover:bg-white py-3 text-xs font-bold text-[#090909] transition text-center shadow-lg"
                  >
                    Go to Award Dashboard →
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
