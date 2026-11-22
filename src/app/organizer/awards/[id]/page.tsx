"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";

const formatNaira = (amount: number) => {
  return "₦" + Math.round(amount).toLocaleString();
};

export default function AwardWorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const awardId = params.id as string;

  const [award, setAward] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<
    "overview" | "categories" | "nominations" | "nominees" | "pricing" | "analytics" | "results"
  >("overview");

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

  // Modals
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isEditAwardModalOpen, setIsEditAwardModalOpen] = useState(false);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [isEditCategoryModalOpen, setIsEditCategoryModalOpen] = useState(false);
  const [targetCategory, setTargetCategory] = useState<any>(null);
  const [isDeleteCategoryModalOpen, setIsDeleteCategoryModalOpen] = useState(false);

  // Nomination review modals
  const [targetNomination, setTargetNomination] = useState<any>(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [nominationFilter, setNominationFilter] = useState<string>("PENDING");

  // Nominee edit modal
  const [targetNominee, setTargetNominee] = useState<any>(null);
  const [isEditNomineeModalOpen, setIsEditNomineeModalOpen] = useState(false);
  const [isDeleteNomineeModalOpen, setIsDeleteNomineeModalOpen] = useState(false);

  // Status Change Confirmation Modals
  const [isStatusConfirmModalOpen, setIsStatusConfirmModalOpen] = useState(false);
  const [statusChangeType, setStatusChangeType] = useState<"nomination" | "voting" | "publishWinners">("voting");
  const [targetStatusValue, setTargetStatusValue] = useState<any>(null);

  // Form states
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRules, setEditRules] = useState("");
  const [editPricePerVote, setEditPricePerVote] = useState("100");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryMaxNominees, setNewCategoryMaxNominees] = useState("10");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Approved nominee edit fields
  const [editNomineeName, setEditNomineeName] = useState("");
  const [editNomineeBio, setEditNomineeBio] = useState("");

  // Analytics data
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  // Copy feedback
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  const fetchAward = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/awards/${awardId}`);
      setAward(res.data);
      setEditTitle(res.data.title || "");
      setEditDescription(res.data.description || "");
      setEditRules(res.data.rules || "");
      setEditPricePerVote(String(res.data.pricePerVote || 100));
    } catch (err: any) {
      console.error("Failed to fetch award:", err);
      setError(err.response?.data?.message || "Award competition not found.");
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await api.get(`/awards/${awardId}/analytics`);
      setAnalyticsData(res.data);
    } catch (err) {
      console.error("Failed to load analytics:", err);
    }
  };

  useEffect(() => {
    if (awardId) {
      fetchAward();
    }
  }, [awardId]);

  useEffect(() => {
    if (activeTab === "analytics" && awardId) {
      fetchAnalytics();
    }
  }, [activeTab, awardId]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://swyft-ticket.name.ng";
  const publicSlug = award?.slug || award?.id;
  const publicVotingUrl = `${origin}/awards/${publicSlug}`;
  const publicNominationUrl = `${origin}/awards/${publicSlug}/nominate`;

  const copyToClipboard = (url: string, key: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(key);
    triggerToast("Link copied to clipboard!", "success");
    setTimeout(() => setCopiedLink(null), 2500);
  };

  // Category Actions
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setIsSaving(true);
    try {
      await api.post("/awards/categories", {
        awardId: award.id,
        name: newCategoryName.trim(),
        description: newCategoryDesc.trim() || undefined,
        maxNominees: parseInt(newCategoryMaxNominees) || 10,
      });
      triggerToast("Category added successfully!", "success");
      setIsAddCategoryModalOpen(false);
      setNewCategoryName("");
      setNewCategoryDesc("");
      setNewCategoryMaxNominees("10");
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to create category", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCategory || !targetCategory.name.trim()) return;
    setIsSaving(true);
    try {
      await api.patch(`/awards/categories/${targetCategory.id}`, {
        name: targetCategory.name.trim(),
        description: targetCategory.description || undefined,
        maxNominees: parseInt(targetCategory.maxNominees) || 10,
      });
      triggerToast("Category updated!", "success");
      setIsEditCategoryModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to update category", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!targetCategory) return;
    setIsSaving(true);
    try {
      await api.delete(`/awards/categories/${targetCategory.id}`);
      triggerToast("Category deleted", "success");
      setIsDeleteCategoryModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to delete category", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Nomination Review Actions
  const handleApproveNomination = async () => {
    if (!targetNomination) return;
    setIsSaving(true);
    try {
      await api.patch(`/awards/nominations/${targetNomination.id}/review`, {
        status: "APPROVED",
        nomineeName: editNomineeName.trim() || undefined,
        nomineeBio: editNomineeBio.trim() || undefined,
      });
      triggerToast("Nomination approved! Candidate added to voting roster.", "success");
      setIsApproveModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to approve nomination", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRejectNomination = async () => {
    if (!targetNomination) return;
    setIsSaving(true);
    try {
      await api.patch(`/awards/nominations/${targetNomination.id}/review`, {
        status: "REJECTED",
      });
      triggerToast("Nomination rejected.", "success");
      setIsRejectModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to reject nomination", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Nominee Edit & Delete Actions
  const handleUpdateNominee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetNominee) return;
    setIsSaving(true);
    try {
      await api.patch(`/awards/nominees/${targetNominee.id}`, {
        name: targetNominee.name,
        biography: targetNominee.biography,
      });
      triggerToast("Nominee profile updated", "success");
      setIsEditNomineeModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to update nominee", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteNominee = async () => {
    if (!targetNominee) return;
    setIsSaving(true);
    try {
      await api.delete(`/awards/nominees/${targetNominee.id}`);
      triggerToast("Nominee removed from roster", "success");
      setIsDeleteNomineeModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to remove nominee", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Status & Price Settings
  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await api.patch(`/awards/${award.id}/settings`, {
        pricePerVote: parseFloat(editPricePerVote) || 100,
      });
      triggerToast("Vote price updated successfully!", "success");
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to update price", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const executeStatusChange = async () => {
    setIsSaving(true);
    try {
      if (statusChangeType === "nomination") {
        await api.patch(`/awards/${award.id}/settings`, {
          nominationStatus: targetStatusValue,
        });
        triggerToast(`Nominations are now ${targetStatusValue.toLowerCase()}!`, "success");
      } else if (statusChangeType === "voting") {
        await api.patch(`/awards/${award.id}/settings`, {
          votingStatus: targetStatusValue,
        });
        triggerToast(`Voting status changed to ${targetStatusValue}!`, "success");
      } else if (statusChangeType === "publishWinners") {
        await api.patch(`/awards/${award.id}/publish-winners`, {
          areWinnersPublished: targetStatusValue,
        });
        triggerToast(
          targetStatusValue ? "Official winners published to public page!" : "Winners unpublished.",
          "success"
        );
      }
      setIsStatusConfirmModalOpen(false);
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to change status", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickCloseNominationsAndStartVoting = async () => {
    setIsSaving(true);
    try {
      await api.patch(`/awards/${award.id}/settings`, {
        nominationStatus: "CLOSED",
        votingStatus: "ACTIVE",
      });
      triggerToast("Nominations closed and voting is now LIVE! 🎉", "success");
      fetchAward();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || "Failed to activate voting", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // CSV Export
  const handleDownloadCsv = async () => {
    try {
      const response = await api.get(`/awards/${award.id}/export-csv`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${award.slug}-voting-report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      triggerToast("CSV report downloaded", "success");
    } catch (err) {
      triggerToast("Failed to download CSV report", "error");
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl bg-[#141414] border border-[#262626]" />
        <div className="h-64 rounded-2xl bg-[#141414] border border-[#262626]" />
      </div>
    );
  }

  if (error || !award) {
    return (
      <div className="rounded-2xl border border-rose-900/30 bg-rose-950/10 p-8 text-center text-rose-300">
        <p className="text-sm font-semibold">{error || "Award competition not found"}</p>
        <Link
          href="/organizer/awards"
          className="mt-4 inline-block text-xs text-[#fafafa] underline hover:no-underline"
        >
          ← Back to Swyft Awards
        </Link>
      </div>
    );
  }

  const nominations = award.nominations || [];
  const filteredNominations =
    nominationFilter === "ALL"
      ? nominations
      : nominations.filter((n: any) => n.status === nominationFilter);

  const categories = award.categories || [];
  const nominees = award.nominees || [];

  return (
    <div className="space-y-6 pb-16 text-[#fafafa]">
      {/* Toast Feedback */}
      {toast.show && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-2xl transition-all ${
            toast.type === "success"
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border border-rose-500/30 text-rose-300"
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <div className="flex flex-col gap-4 border-b border-[#262626] pb-6">
        <div className="flex items-center gap-2 text-xs text-[#9ca3af]">
          <Link href="/organizer/awards" className="hover:text-white transition">
            Swyft Awards
          </Link>
          <span>/</span>
          <span className="text-[#fafafa] truncate max-w-xs">{award.title}</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {award.bannerUrl && (
              <img
                src={award.bannerUrl}
                alt=""
                className="h-12 w-12 rounded-xl object-cover border border-[#262626] hidden sm:block"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#fafafa]">{award.title}</h1>

                {/* Status Badges */}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                    award.nominationStatus === "OPEN"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      : "bg-neutral-800 text-neutral-400 border-neutral-700"
                  }`}
                >
                  Nomination: {award.nominationStatus}
                </span>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                    award.votingStatus === "ACTIVE"
                      ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                      : award.votingStatus === "PAUSED"
                      ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                      : "bg-neutral-800 text-neutral-400 border-neutral-700"
                  }`}
                >
                  Voting: {award.votingStatus}
                </span>

                {award.areWinnersPublished && (
                  <span className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-purple-500/10 text-purple-300 border border-purple-500/30">
                    Winners Published
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#9ca3af]">
                Slug: <code className="text-neutral-300 font-mono">/awards/{award.slug}</code> • Price:{" "}
                <span className="font-semibold text-emerald-400">₦{award.pricePerVote}</span> / vote
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#171717] px-4 py-2 text-xs font-semibold text-[#fafafa] hover:bg-[#202020] transition cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              Share Links
            </button>

            <a
              href={publicVotingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 transition"
            >
              Public Page
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>
        </div>

        {/* WORKSPACE TABS */}
        <div className="flex gap-1 overflow-x-auto border-t border-[#262626] pt-4 mt-2 no-scrollbar">
          {[
            { id: "overview", label: "Overview" },
            { id: "categories", label: `Categories (${categories.length})` },
            {
              id: "nominations",
              label: `Nominations (${
                award.stats?.pendingNominations > 0 ? `${award.stats.pendingNominations} pending` : nominations.length
              })`,
            },
            { id: "nominees", label: `Approved Nominees (${nominees.length})` },
            { id: "pricing", label: "Voting & Pricing" },
            { id: "analytics", label: "Analytics & Revenue" },
            { id: "results", label: "Results & Winners" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#fafafa] text-[#0a0a0a] font-semibold"
                  : "text-[#9ca3af] hover:bg-[#1a1a1a] hover:text-[#fafafa]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── SIMPLE QUICK ACTION BANNER (NOMINATIONS VS VOTING PHASE) ── */}
      {award.nominationStatus === "OPEN" ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 text-lg">
              📢
            </span>
            <div>
              <p className="text-sm font-bold text-[#fafafa]">Public Nominations are currently OPEN</p>
              <p className="text-xs text-[#9ca3af]">
                Share your nomination link so people can submit candidate photos and bios. Once ready, click Close Nominations to start voting!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => copyToClipboard(publicNominationUrl, "nomination")}
              className="flex-1 sm:flex-none rounded-full bg-[#1c1c1c] border border-[#333] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252525] transition cursor-pointer"
            >
              {copiedLink === "nomination" ? "Copied! 📋" : "Copy Nomination Link"}
            </button>
            <button
              onClick={handleQuickCloseNominationsAndStartVoting}
              disabled={isSaving}
              className="flex-1 sm:flex-none rounded-full bg-emerald-400 px-5 py-2 text-xs font-bold text-black hover:bg-emerald-300 transition cursor-pointer shadow-lg disabled:opacity-50"
            >
              Close Nominations & Start Voting →
            </button>
          </div>
        </div>
      ) : award.votingStatus === "ACTIVE" ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-lg">
              ⚡
            </span>
            <div>
              <p className="text-sm font-bold text-emerald-300">Paid Voting is LIVE!</p>
              <p className="text-xs text-[#9ca3af]">
                Voters can view approved candidates and purchase votes at <strong className="text-white">₦{award.pricePerVote}</strong> per vote.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => copyToClipboard(publicVotingUrl, "voting")}
              className="flex-1 sm:flex-none rounded-full bg-[#fafafa] px-5 py-2 text-xs font-bold text-[#0a0a0a] hover:bg-white/90 transition cursor-pointer shadow-md"
            >
              {copiedLink === "voting" ? "Copied! 📋" : "Copy Voting Link"}
            </button>
            <a
              href={publicVotingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none rounded-full bg-[#1c1c1c] border border-[#333] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252525] transition text-center"
            >
              View Voting Page ↗
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-blue-500/30 bg-blue-950/20 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 text-lg">
              🗳️
            </span>
            <div>
              <p className="text-sm font-bold text-blue-300">Nominations Closed — Ready to Start Voting</p>
              <p className="text-xs text-[#9ca3af]">
                Candidate submissions are closed. Approve candidates in the Nominations tab, then activate voting!
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setStatusChangeType("voting");
              setTargetStatusValue("ACTIVE");
              setIsStatusConfirmModalOpen(true);
            }}
            className="w-full sm:w-auto rounded-full bg-blue-500 px-5 py-2 text-xs font-bold text-white hover:bg-blue-400 transition cursor-pointer shadow-lg"
          >
            Activate Voting Now 🚀
          </button>
        </div>
      )}

      {/* ── TAB 1: OVERVIEW ───────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Total Revenue</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                {formatNaira(award.stats?.totalRevenue || 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#737373]">From verified votes</p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Total Votes</p>
              <p className="mt-2 text-2xl font-bold text-[#fafafa]">{award.stats?.totalVotes || 0}</p>
              <p className="mt-1 text-[11px] text-[#737373]">Ballots received</p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Approved Nominees</p>
              <p className="mt-2 text-2xl font-bold text-[#fafafa]">{nominees.length}</p>
              <p className="mt-1 text-[11px] text-[#737373]">Active candidates</p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Pending Review</p>
              <p className="mt-2 text-2xl font-bold text-amber-400">{award.stats?.pendingNominations || 0}</p>
              <p className="mt-1 text-[11px] text-[#737373]">Awaiting your approval</p>
            </div>
          </div>

          {/* Quick Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </span>
                <h4 className="text-sm font-semibold text-[#fafafa]">Add Award Categories</h4>
              </div>
              <p className="mt-2 text-xs text-[#9ca3af]">
                Organize your competition into categories for contestants to compete in.
              </p>
              <button
                onClick={() => setIsAddCategoryModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#333] bg-[#1c1c1c] px-3.5 py-1.5 text-xs font-medium text-[#fafafa] hover:bg-[#252525] transition cursor-pointer"
              >
                + Add Category
              </button>
            </div>

            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <polyline points="16 11 18 13 22 9" />
                  </svg>
                </span>
                <h4 className="text-sm font-semibold text-[#fafafa]">Review Nominations</h4>
              </div>
              <p className="mt-2 text-xs text-[#9ca3af]">
                {award.stats?.pendingNominations || 0} candidate submissions are waiting for your approval.
              </p>
              <button
                onClick={() => setActiveTab("nominations")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#333] bg-[#1c1c1c] px-3.5 py-1.5 text-xs font-medium text-[#fafafa] hover:bg-[#252525] transition cursor-pointer"
              >
                Review Queue →
              </button>
            </div>

            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polygon points="10 8 16 12 10 16 10 8" />
                  </svg>
                </span>
                <h4 className="text-sm font-semibold text-[#fafafa]">Voting Phase</h4>
              </div>
              <p className="mt-2 text-xs text-[#9ca3af]">
                Current status:{" "}
                <span className="font-semibold text-[#fafafa] uppercase">{award.votingStatus}</span>. Configure
                pricing and activate voting.
              </p>
              <button
                onClick={() => setActiveTab("pricing")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#333] bg-[#1c1c1c] px-3.5 py-1.5 text-xs font-medium text-[#fafafa] hover:bg-[#252525] transition cursor-pointer"
              >
                Configure Voting →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: CATEGORIES ─────────────────────────────────────────── */}
      {activeTab === "categories" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold">Award Categories</h3>
              <p className="text-xs text-[#9ca3af]">Categories where nominees can be nominated and voted for</p>
            </div>
            <button
              onClick={() => setIsAddCategoryModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 transition cursor-pointer"
            >
              + Add Category
            </button>
          </div>

          {categories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#262626] bg-[#111] p-12 text-center">
              <p className="text-sm text-[#9ca3af]">No categories added yet.</p>
              <button
                onClick={() => setIsAddCategoryModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-2 text-xs font-semibold text-[#0a0a0a]"
              >
                + Add Your First Category
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat: any) => {
                const catNominees = nominees.filter((n: any) => n.categoryId === cat.id);
                return (
                  <div
                    key={cat.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#262626] bg-[#121212] p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-[#fafafa]">{cat.name}</h4>
                        <span className="rounded-full bg-[#1c1c1c] border border-[#262626] px-2.5 py-0.5 text-[10px] text-[#9ca3af]">
                          Max: {cat.maxNominees || "Unlimited"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#9ca3af] line-clamp-2">
                        {cat.description || "No category description."}
                      </p>

                      <div className="mt-4 flex items-center gap-2 text-xs text-[#737373]">
                        <span>Approved Nominees:</span>
                        <span className="font-semibold text-[#fafafa]">{catNominees.length}</span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#262626] pt-3">
                      <button
                        onClick={() => {
                          setTargetCategory({ ...cat });
                          setIsEditCategoryModalOpen(true);
                        }}
                        className="rounded-full px-3 py-1 text-xs text-[#9ca3af] hover:text-white hover:bg-[#1a1a1a] transition cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          setTargetCategory(cat);
                          setIsDeleteCategoryModalOpen(true);
                        }}
                        className="rounded-full px-3 py-1 text-xs text-rose-400 hover:bg-rose-950/30 transition cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: NOMINATIONS REVIEW ─────────────────────────────────── */}
      {activeTab === "nominations" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold">Candidate Nominations</h3>
              <p className="text-xs text-[#9ca3af]">Review candidate nominations submitted by the public</p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 rounded-full border border-[#262626] bg-[#121212] p-1">
              {["PENDING", "APPROVED", "REJECTED", "ALL"].map((st) => (
                <button
                  key={st}
                  onClick={() => setNominationFilter(st)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                    nominationFilter === st
                      ? "bg-[#fafafa] text-[#0a0a0a] font-semibold"
                      : "text-[#9ca3af] hover:text-white"
                  }`}
                >
                  {st.charAt(0) + st.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {filteredNominations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#262626] bg-[#111] p-12 text-center text-[#9ca3af]">
              <p className="text-sm font-medium">No nominations found for this filter.</p>
              <p className="mt-1 text-xs text-[#737373]">
                Share your public nomination link to invite candidates!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredNominations.map((nom: any) => {
                const category = categories.find((c: any) => c.id === nom.categoryId);

                return (
                  <div
                    key={nom.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#262626] bg-[#121212]"
                  >
                    <div className="p-5">
                      <div className="flex items-start gap-3.5">
                        <div className="h-14 w-14 rounded-xl overflow-hidden bg-[#1c1c1c] border border-[#262626] flex-shrink-0">
                          {nom.nomineeImageUrl ? (
                            <img src={nom.nomineeImageUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs text-[#737373]">
                              No Photo
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="inline-block rounded-full bg-[#1c1c1c] border border-[#262626] px-2.5 py-0.5 text-[10px] text-amber-400 font-medium">
                            {category?.name || "Category"}
                          </span>
                          <h4 className="mt-1 text-sm font-bold text-[#fafafa] truncate">{nom.nomineeName}</h4>
                          <span
                            className={`inline-block mt-0.5 text-[10px] font-semibold ${
                              nom.status === "APPROVED"
                                ? "text-emerald-400"
                                : nom.status === "REJECTED"
                                ? "text-rose-400"
                                : "text-amber-400"
                            }`}
                          >
                            Status: {nom.status}
                          </span>
                        </div>
                      </div>

                      {/* Bio */}
                      <p className="mt-3 text-xs text-[#9ca3af] line-clamp-3 bg-[#171717] p-2.5 rounded-xl border border-[#222]">
                        {nom.nomineeBio || "No candidate biography provided."}
                      </p>

                      {/* Nominator Details */}
                      <div className="mt-3 text-[11px] text-[#737373]">
                        <span>Nominated by: </span>
                        <span className="text-[#fafafa] font-medium">{nom.nominatorName}</span>
                        {nom.nominatorContact && <span> ({nom.nominatorContact})</span>}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex items-center justify-between border-t border-[#262626] bg-[#141414] px-4 py-2.5">
                      {nom.status === "PENDING" ? (
                        <>
                          <button
                            onClick={() => {
                              setTargetNomination(nom);
                              setIsRejectModalOpen(true);
                            }}
                            className="rounded-full px-3 py-1 text-xs text-rose-400 hover:bg-rose-950/30 transition cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => {
                              setTargetNomination(nom);
                              setEditNomineeName(nom.nomineeName);
                              setEditNomineeBio(nom.nomineeBio || "");
                              setIsApproveModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-1 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 transition cursor-pointer"
                          >
                            Approve Candidate
                          </button>
                        </>
                      ) : (
                        <div className="flex w-full items-center justify-between">
                          <span className="text-[11px] text-[#737373]">
                            Reviewed: {new Date(nom.submittedAt).toLocaleDateString()}
                          </span>
                          {nom.status === "REJECTED" ? (
                            <button
                              onClick={() => {
                                setTargetNomination(nom);
                                setEditNomineeName(nom.nomineeName);
                                setEditNomineeBio(nom.nomineeBio || "");
                                setIsApproveModalOpen(true);
                              }}
                              className="text-xs text-emerald-400 hover:underline cursor-pointer"
                            >
                              Reconsider & Approve
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                setTargetNomination(nom);
                                setIsRejectModalOpen(true);
                              }}
                              className="text-xs text-rose-400 hover:underline cursor-pointer"
                            >
                              Revoke Approval
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: APPROVED NOMINEES ──────────────────────────────────── */}
      {activeTab === "nominees" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold">Approved Nominees (Voting Roster)</h3>
              <p className="text-xs text-[#9ca3af]">Active candidates visible on the public voting page</p>
            </div>
            <span className="text-xs text-[#737373]">Total: {nominees.length} active candidates</span>
          </div>

          {nominees.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#262626] bg-[#111] p-12 text-center text-[#9ca3af]">
              <p className="text-sm font-medium">No approved nominees yet.</p>
              <p className="mt-1 text-xs text-[#737373]">
                Go to the Nominations tab and approve candidate submissions to populate the voting roster.
              </p>
              <button
                onClick={() => setActiveTab("nominations")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-2 text-xs font-semibold text-[#0a0a0a]"
              >
                Go to Nominations Review
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {nominees.map((nominee: any) => {
                const category = categories.find((c: any) => c.id === nominee.categoryId);

                return (
                  <div
                    key={nominee.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#262626] bg-[#121212]"
                  >
                    <div className="p-5">
                      <div className="flex items-center gap-3.5">
                        <div className="h-16 w-16 rounded-2xl overflow-hidden bg-[#1c1c1c] border border-[#262626] flex-shrink-0">
                          {nominee.imageUrl ? (
                            <img src={nominee.imageUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs text-[#737373]">
                              No Photo
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="inline-block rounded-full bg-[#1c1c1c] border border-[#262626] px-2 py-0.5 text-[10px] text-amber-400 font-medium">
                            {category?.name || "Category"}
                          </span>
                          <h4 className="mt-1 text-sm font-bold text-[#fafafa] truncate">{nominee.name}</h4>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-xs font-bold text-emerald-400">
                              {nominee.voteCount || 0} votes
                            </span>
                            <span className="text-[10px] text-[#737373]">
                              ({formatNaira((nominee.voteCount || 0) * (award.pricePerVote || 100))})
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-[#9ca3af] line-clamp-2">
                        {nominee.biography || "No biography details."}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-[#262626] bg-[#141414] px-4 py-2.5">
                      <button
                        onClick={() => {
                          setTargetNominee({ ...nominee });
                          setIsEditNomineeModalOpen(true);
                        }}
                        className="rounded-full px-3 py-1 text-xs text-[#9ca3af] hover:text-white transition cursor-pointer"
                      >
                        Edit Profile
                      </button>
                      <button
                        onClick={() => {
                          setTargetNominee(nominee);
                          setIsDeleteNomineeModalOpen(true);
                        }}
                        className="rounded-full px-3 py-1 text-xs text-rose-400 hover:bg-rose-950/30 transition cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 5: VOTING & PRICING CONTROLS ───────────────────────────── */}
      {activeTab === "pricing" && (
        <div className="space-y-6 max-w-2xl">
          {/* Price setting */}
          <div className="rounded-2xl border border-[#262626] bg-[#121212] p-6">
            <h3 className="text-base font-bold">Vote Pricing (₦)</h3>
            <p className="mt-1 text-xs text-[#9ca3af]">
              Set how much voters pay for a single ballot. Totals are calculated dynamically.
            </p>

            <form onSubmit={handleSavePricing} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">Cost Per Vote</label>
                <div className="relative max-w-xs">
                  <span className="absolute left-3.5 top-2.5 text-xs text-[#737373]">₦</span>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    required
                    value={editPricePerVote}
                    onChange={(e) => setEditPricePerVote(e.target.value)}
                    className="w-full rounded-xl border border-[#262626] bg-[#171717] pl-8 pr-4 py-2.5 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                  />
                </div>
              </div>

              {/* Dynamic Preview */}
              <div className="rounded-xl border border-[#262626] bg-[#171717] p-3 text-xs text-[#9ca3af] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#737373] tracking-wider">
                  Voter Bundle Preview
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
                  <div className="bg-[#121212] p-2 rounded-lg border border-[#222]">
                    <p className="text-[10px] text-[#737373]">1 Vote</p>
                    <p className="font-semibold text-emerald-400">
                      {formatNaira(parseFloat(editPricePerVote) || 100)}
                    </p>
                  </div>
                  <div className="bg-[#121212] p-2 rounded-lg border border-[#222]">
                    <p className="text-[10px] text-[#737373]">10 Votes</p>
                    <p className="font-semibold text-emerald-400">
                      {formatNaira((parseFloat(editPricePerVote) || 100) * 10)}
                    </p>
                  </div>
                  <div className="bg-[#121212] p-2 rounded-lg border border-[#222]">
                    <p className="text-[10px] text-[#737373]">50 Votes</p>
                    <p className="font-semibold text-emerald-400">
                      {formatNaira((parseFloat(editPricePerVote) || 100) * 50)}
                    </p>
                  </div>
                  <div className="bg-[#121212] p-2 rounded-lg border border-[#222]">
                    <p className="text-[10px] text-[#737373]">100 Votes</p>
                    <p className="font-semibold text-emerald-400">
                      {formatNaira((parseFloat(editPricePerVote) || 100) * 100)}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="rounded-full bg-[#fafafa] px-5 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? "Saving..." : "Save Pricing"}
              </button>
            </form>
          </div>

          {/* Phase Control Toggles */}
          <div className="rounded-2xl border border-[#262626] bg-[#121212] p-6 space-y-6">
            <h3 className="text-base font-bold">Independent Phase Controls</h3>

            {/* Nomination Phase Toggle */}
            <div className="flex items-center justify-between border-b border-[#262626] pb-5">
              <div>
                <p className="text-sm font-semibold text-[#fafafa]">Public Nominations</p>
                <p className="text-xs text-[#9ca3af]">
                  {award.nominationStatus === "OPEN"
                    ? "Currently accepting nominations from the public."
                    : "Nominations are closed. No new submissions can be made."}
                </p>
              </div>

              <button
                onClick={() => {
                  setStatusChangeType("nomination");
                  setTargetStatusValue(award.nominationStatus === "OPEN" ? "CLOSED" : "OPEN");
                  setIsStatusConfirmModalOpen(true);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  award.nominationStatus === "OPEN"
                    ? "border border-rose-500/30 text-rose-400 hover:bg-rose-950/30"
                    : "bg-emerald-500 text-black font-bold hover:bg-emerald-400"
                }`}
              >
                {award.nominationStatus === "OPEN" ? "Close Nominations" : "Open Nominations"}
              </button>
            </div>

            {/* Voting Phase Toggle */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#fafafa]">Paid Voting System</p>
                <p className="text-xs text-[#9ca3af]">
                  Current status:{" "}
                  <span className="font-semibold text-emerald-400 uppercase">{award.votingStatus}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {award.votingStatus !== "ACTIVE" && (
                  <button
                    onClick={() => {
                      setStatusChangeType("voting");
                      setTargetStatusValue("ACTIVE");
                      setIsStatusConfirmModalOpen(true);
                    }}
                    className="rounded-full bg-emerald-500 text-black px-4 py-1.5 text-xs font-bold hover:bg-emerald-400 transition cursor-pointer"
                  >
                    Activate Voting
                  </button>
                )}

                {award.votingStatus === "ACTIVE" && (
                  <button
                    onClick={() => {
                      setStatusChangeType("voting");
                      setTargetStatusValue("PAUSED");
                      setIsStatusConfirmModalOpen(true);
                    }}
                    className="rounded-full border border-amber-500/30 text-amber-400 px-4 py-1.5 text-xs font-semibold hover:bg-amber-950/30 transition cursor-pointer"
                  >
                    Pause Voting
                  </button>
                )}

                {award.votingStatus !== "CLOSED" && (
                  <button
                    onClick={() => {
                      setStatusChangeType("voting");
                      setTargetStatusValue("CLOSED");
                      setIsStatusConfirmModalOpen(true);
                    }}
                    className="rounded-full border border-rose-500/30 text-rose-400 px-4 py-1.5 text-xs font-semibold hover:bg-rose-950/30 transition cursor-pointer"
                  >
                    Close Voting
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 6: ANALYTICS & REVENUE ────────────────────────────────── */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold">Voting & Revenue Analytics</h3>
              <p className="text-xs text-[#9ca3af]">Track verified payments, vote counts, and transactions</p>
            </div>
            <button
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#171717] px-4 py-2 text-xs font-semibold text-[#fafafa] hover:bg-[#222] transition cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Download CSV Report
            </button>
          </div>

          {/* Revenue Breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Gross Revenue</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                {formatNaira(analyticsData?.summary?.grossRevenue || 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#737373]">Total paid by voters</p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Successful Orders</p>
              <p className="mt-2 text-2xl font-bold text-[#fafafa]">
                {analyticsData?.summary?.totalSuccessfulTransactions || 0}
              </p>
              <p className="mt-1 text-[11px] text-[#737373]">Completed checkouts</p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Platform Charges</p>
              <p className="mt-2 text-2xl font-bold text-[#fafafa]">₦0</p>
              <p className="mt-1 text-[11px] text-[#737373]">100% to organizer</p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#121212] p-4.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">Organizer Earnings</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                {formatNaira(analyticsData?.summary?.organizerEarnings || 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#737373]">Available in your wallet</p>
            </div>
          </div>

          {/* Votes by Category */}
          <div className="rounded-2xl border border-[#262626] bg-[#121212] p-6">
            <h4 className="text-sm font-bold text-[#fafafa] mb-4">Votes by Category</h4>
            <div className="space-y-3">
              {(analyticsData?.categoryStats || []).map((cat: any) => {
                const total = analyticsData?.summary?.totalVotes || 1;
                const percentage = Math.round(((cat.votes || 0) / (total || 1)) * 100);

                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#fafafa]">{cat.name}</span>
                      <span className="text-[#9ca3af]">
                        {cat.votes} votes ({formatNaira(cat.revenue)})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#1c1c1c] overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 7: RESULTS & WINNERS ──────────────────────────────────── */}
      {activeTab === "results" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#262626] pb-5">
            <div>
              <h3 className="text-base font-bold">Official Results & Winners</h3>
              <p className="text-xs text-[#9ca3af]">
                Candidates ranked by verified vote totals per category.
              </p>
            </div>

            <button
              onClick={() => {
                setStatusChangeType("publishWinners");
                setTargetStatusValue(!award.areWinnersPublished);
                setIsStatusConfirmModalOpen(true);
              }}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition cursor-pointer ${
                award.areWinnersPublished
                  ? "border border-purple-500/30 text-purple-300 hover:bg-purple-950/30"
                  : "bg-purple-600 text-white hover:bg-purple-500"
              }`}
            >
              {award.areWinnersPublished ? "Unpublish Winners" : "Publish Winners to Public Page"}
            </button>
          </div>

          {/* Results by Category */}
          <div className="space-y-8">
            {categories.map((category: any) => {
              const catNominees = nominees
                .filter((n: any) => n.categoryId === category.id)
                .sort((a: any, b: any) => (b.voteCount || 0) - (a.voteCount || 0));

              return (
                <div key={category.id} className="rounded-2xl border border-[#262626] bg-[#121212] p-6">
                  <div className="flex items-center justify-between mb-4 border-b border-[#222] pb-3">
                    <h4 className="text-sm font-bold text-amber-400">{category.name}</h4>
                    <span className="text-xs text-[#737373]">
                      Total votes: {catNominees.reduce((a: number, b: any) => a + (b.voteCount || 0), 0)}
                    </span>
                  </div>

                  {catNominees.length === 0 ? (
                    <p className="text-xs text-[#737373]">No approved candidates in this category.</p>
                  ) : (
                    <div className="space-y-3">
                      {catNominees.map((nom: any, index: number) => {
                        const isWinner = index === 0 && (nom.voteCount || 0) > 0;
                        const isTie =
                          index === 0 &&
                          catNominees.length > 1 &&
                          catNominees[0].voteCount === catNominees[1].voteCount &&
                          catNominees[0].voteCount > 0;

                        return (
                          <div
                            key={nom.id}
                            className={`flex items-center justify-between p-3.5 rounded-xl border transition ${
                              isWinner
                                ? "bg-amber-500/10 border-amber-500/30"
                                : "bg-[#171717] border-[#222]"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                                  index === 0
                                    ? "bg-amber-400 text-black"
                                    : index === 1
                                    ? "bg-neutral-400 text-black"
                                    : index === 2
                                    ? "bg-amber-700 text-white"
                                    : "bg-[#262626] text-[#9ca3af]"
                                }`}
                              >
                                {index + 1}
                              </span>

                              <div className="h-10 w-10 rounded-xl overflow-hidden bg-[#222]">
                                {nom.imageUrl && (
                                  <img src={nom.imageUrl} alt="" className="h-full w-full object-cover" />
                                )}
                              </div>

                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-xs font-bold text-[#fafafa]">{nom.name}</p>
                                  {isWinner && !isTie && (
                                    <span className="rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 text-[9px] font-bold uppercase">
                                      Winner 👑
                                    </span>
                                  )}
                                  {isTie && (
                                    <span className="rounded-full bg-blue-400/20 text-blue-300 border border-blue-400/30 px-2 py-0.5 text-[9px] font-bold uppercase">
                                      Tie ⚖️
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <p className="text-sm font-bold text-emerald-400">{nom.voteCount || 0} votes</p>
                              <p className="text-[10px] text-[#737373]">
                                {formatNaira((nom.voteCount || 0) * (award.pricePerVote || 100))}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── SHARE MODAL ──────────────────────────────────────────────── */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl border border-[#262626] bg-[#121212] p-6 sm:p-8 shadow-2xl text-[#fafafa]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Share Award Links</h3>
              <button
                onClick={() => setIsShareModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1c1c1c] text-[#9ca3af] hover:text-white"
              >
                ×
              </button>
            </div>
            <p className="mt-1 text-xs text-[#9ca3af]">
              Share these links with participants, voters, and communities.
            </p>

            <div className="mt-6 space-y-4">
              {/* Public Voting Link */}
              <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                    Public Voting Link
                  </span>
                  <span className="text-[10px] text-[#737373]">For voters to cast votes</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publicVotingUrl}
                    className="flex-1 rounded-xl border border-[#262626] bg-[#0f0f0f] px-3 py-2 text-xs font-mono text-[#fafafa]"
                  />
                  <button
                    onClick={() => copyToClipboard(publicVotingUrl, "voting")}
                    className="rounded-xl bg-[#fafafa] px-3 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 cursor-pointer"
                  >
                    {copiedLink === "voting" ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>

              {/* Public Nomination Link */}
              <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                    Public Nomination Link
                  </span>
                  <span className="text-[10px] text-[#737373]">For candidate submissions</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publicNominationUrl}
                    className="flex-1 rounded-xl border border-[#262626] bg-[#0f0f0f] px-3 py-2 text-xs font-mono text-[#fafafa]"
                  />
                  <button
                    onClick={() => copyToClipboard(publicNominationUrl, "nomination")}
                    className="rounded-xl bg-[#fafafa] px-3 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 cursor-pointer"
                  >
                    {copiedLink === "nomination" ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>

              {/* Quick Social Share */}
              <div className="flex items-center gap-3 pt-2">
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `Vote for your favorite nominees in ${award.title}! Cast your vote here: ${publicVotingUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-full border border-[#262626] bg-[#1c1c1c] py-2 text-center text-xs font-semibold text-[#fafafa] hover:bg-[#252525] transition"
                >
                  Share to WhatsApp
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                    `Vote in ${award.title}! ${publicVotingUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-full border border-[#262626] bg-[#1c1c1c] py-2 text-center text-xs font-semibold text-[#fafafa] hover:bg-[#252525] transition"
                >
                  Share to Twitter
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ADD CATEGORY MODAL ────────────────────────────────────────── */}
      {isAddCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl border border-[#262626] bg-[#121212] p-6 shadow-2xl text-[#fafafa]">
            <h3 className="text-base font-bold">Add Category</h3>
            <p className="text-xs text-[#9ca3af] mt-1">Create an award category for contestants</p>

            <form onSubmit={handleCreateCategory} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1">
                  Category Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Student Entrepreneur of the Year"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1">Max Approved Nominees</label>
                <input
                  type="number"
                  min={1}
                  value={newCategoryMaxNominees}
                  onChange={(e) => setNewCategoryMaxNominees(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                />
                <p className="mt-1 text-[10px] text-[#737373]">
                  Limits how many candidates you can approve in this category (default 10)
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1">Description (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Criteria or eligibility requirements..."
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#262626]">
                <button
                  type="button"
                  onClick={() => setIsAddCategoryModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs text-[#9ca3af] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-full bg-[#fafafa] px-5 py-2 text-xs font-semibold text-[#0a0a0a] disabled:opacity-50"
                >
                  {isSaving ? "Adding..." : "Add Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── APPROVE NOMINATION MODAL ──────────────────────────────────── */}
      {isApproveModalOpen && targetNomination && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl border border-[#262626] bg-[#121212] p-6 shadow-2xl text-[#fafafa]">
            <h3 className="text-base font-bold">Approve Candidate</h3>
            <p className="text-xs text-[#9ca3af] mt-1">
              Approving will publish this candidate to the public voting roster.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1">Candidate Name</label>
                <input
                  type="text"
                  value={editNomineeName}
                  onChange={(e) => setEditNomineeName(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1">Biography / Note</label>
                <textarea
                  rows={3}
                  value={editNomineeBio}
                  onChange={(e) => setEditNomineeBio(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[#262626] pt-3">
              <button
                type="button"
                onClick={() => setIsApproveModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs text-[#9ca3af] hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleApproveNomination}
                disabled={isSaving}
                className="rounded-full bg-emerald-500 text-black px-5 py-2 text-xs font-bold hover:bg-emerald-400 disabled:opacity-50"
              >
                {isSaving ? "Approving..." : "Confirm & Approve"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── REJECT NOMINATION MODAL ───────────────────────────────────── */}
      {isRejectModalOpen && targetNomination && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-rose-900/40 bg-[#121212] p-6 shadow-2xl text-[#fafafa]">
            <h3 className="text-base font-bold text-rose-400">Reject Nomination?</h3>
            <p className="mt-2 text-xs text-[#9ca3af]">
              Are you sure you want to reject{" "}
              <strong className="text-white">{targetNomination.nomineeName}</strong>? Rejected candidates will
              never appear on the public voting page.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                onClick={() => setIsRejectModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs text-[#9ca3af] hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectNomination}
                disabled={isSaving}
                className="rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {isSaving ? "Rejecting..." : "Yes, Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── STATUS CHANGE CONFIRMATION MODAL ─────────────────────────── */}
      {isStatusConfirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl border border-[#262626] bg-[#121212] p-6 shadow-2xl text-[#fafafa]">
            <h3 className="text-base font-bold">Confirm Status Change</h3>
            <p className="mt-2 text-xs text-[#9ca3af]">
              {statusChangeType === "nomination"
                ? targetStatusValue === "CLOSED"
                  ? "Are you sure you want to close nominations? People with the link will no longer be able to submit candidates."
                  : "Nominations will now be opened. Anyone with the link will be able to submit candidates."
                : statusChangeType === "voting"
                ? targetStatusValue === "ACTIVE"
                  ? "Voting will now become active! Approved nominees will be visible to the public and paid voting will be accepted. Continue?"
                  : targetStatusValue === "PAUSED"
                  ? "Voting will be temporarily paused. Voters will see a paused notice and cannot cast votes."
                  : "Are you sure you want to close voting? No additional votes will be accepted."
                : targetStatusValue
                ? "Official winners will be published to the public competition page for everyone to see. Continue?"
                : "Winners will be unpublished from the public view."}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[#262626] pt-3">
              <button
                onClick={() => setIsStatusConfirmModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs text-[#9ca3af] hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={executeStatusChange}
                disabled={isSaving}
                className="rounded-full bg-[#fafafa] px-5 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 disabled:opacity-50"
              >
                {isSaving ? "Updating..." : "Yes, Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
