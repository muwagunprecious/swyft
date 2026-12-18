"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { usePaystackPayment } from "react-paystack";
import api from "@/lib/api";

const formatNaira = (amount: number) => {
  return "₦" + Math.round(amount).toLocaleString();
};

export default function PublicAwardCompetitionPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [award, setAward] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isVoteModalOpen, setIsVoteModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  // Selected Candidate for Voting
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);
  const [voteQuantity, setVoteQuantity] = useState<number>(10);
  const [customVoteInput, setCustomVoteInput] = useState<string>("");
  const [voterName, setVoterName] = useState("");
  const [voterEmail, setVoterEmail] = useState("");
  const [isSubmittingVote, setIsSubmittingVote] = useState(false);
  const [paymentResult, setPaymentResult] = useState<any>(null);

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

  const fetchAward = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/awards/public/${slug}`);
      setAward(res.data);
    } catch (err: any) {
      console.error("Failed to load award:", err);
      setError(err.response?.data?.message || "Award competition not found.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) {
      fetchAward();

      // Retrieve saved voter credentials if available
      const savedVoter = localStorage.getItem("swyft_voter");
      if (savedVoter) {
        try {
          const parsed = JSON.parse(savedVoter);
          if (parsed.name) setVoterName(parsed.name);
          if (parsed.email) setVoterEmail(parsed.email);
        } catch (e) {}
      }
    }
  }, [slug]);

  // Vote calculation
  const pricePerVote = award?.pricePerVote || 100;
  const currentQuantity = customVoteInput ? parseInt(customVoteInput) || 1 : voteQuantity;
  const totalAmount = currentQuantity * pricePerVote;

  // Paystack config
  const paystackReference = `AWARD-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const paystackConfig: any = {
    reference: paystackReference,
    email: voterEmail || "voter@swyft.ng",
    amount: totalAmount * 100, // in kobo
    publicKey:
      process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "pk_test_171204c7a940f7191190fc6bbd8e2e4c20092c00",
  };

  const initializePayment = usePaystackPayment(paystackConfig);

  const handleOpenVoteModal = (candidate: any) => {
    if (award.votingStatus !== "ACTIVE") {
      triggerToast(
        award.votingStatus === "PAUSED"
          ? "Voting is temporarily paused."
          : "Voting is not currently active.",
        "error"
      );
      return;
    }
    setSelectedCandidate(candidate);
    setVoteQuantity(10);
    setCustomVoteInput("");
    setIsVoteModalOpen(true);
  };

  const handleVoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voterName.trim()) {
      triggerToast("Please enter your name.", "error");
      return;
    }
    if (!voterEmail.trim()) {
      triggerToast("Please enter your email to receive transaction receipt.", "error");
      return;
    }

    // Save voter info
    localStorage.setItem("swyft_voter", JSON.stringify({ name: voterName, email: voterEmail }));

    // Trigger Paystack
    initializePayment({
      onSuccess: async (refObj?: any) => {
        const finalRef = refObj?.reference || paystackReference;
        setIsSubmittingVote(true);
        try {
          let lastErr: any = null;
          let ok = false;
          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              await api.post("/awards/verify-vote-payment", {
                reference: finalRef,
                awardId: award.id,
                categoryId: selectedCandidate.categoryId || activeCategoryId,
                nomineeId: selectedCandidate.id,
                voteQuantity: currentQuantity,
                voterName: voterName.trim(),
                voterEmail: voterEmail.trim(),
              });
              ok = true;
              break;
            } catch (attemptErr: any) {
              lastErr = attemptErr;
              if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
            }
          }
          if (!ok) throw lastErr;

          setPaymentResult({
            candidateName: selectedCandidate.name,
            votesCast: currentQuantity,
            totalPaid: totalAmount,
            reference: finalRef,
          });

          setIsVoteModalOpen(false);
          setIsSuccessModalOpen(true);
          fetchAward(); // refresh vote counts
        } catch (err: any) {
          triggerToast(err.response?.data?.message || "Failed to verify payment with server", "error");
        } finally {
          setIsSubmittingVote(false);
        }
      },
      onClose: () => {
        triggerToast("Payment cancelled", "error");
      },
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090909] text-[#F5F5F5] p-6 sm:p-12 flex flex-col items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#262626] border-t-[#D6AE58]" />
        <p className="mt-4 text-xs font-mono tracking-wider text-[#A1A1AA] uppercase">Loading Award Competition...</p>
      </div>
    );
  }

  if (error || !award) {
    return (
      <div className="min-h-screen bg-[#090909] text-[#F5F5F5] p-6 flex flex-col items-center justify-center text-center">
        <div className="rounded-3xl border border-[#262626] bg-[#171717] p-8 sm:p-10 max-w-md shadow-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400 border border-rose-500/20 mx-auto mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-[#F5F5F5]">Award Not Found</h2>
          <p className="mt-2 text-xs text-[#A1A1AA] leading-relaxed">
            {error || "This award competition does not exist or has been removed."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-[#F5F5F5] px-6 py-2.5 text-xs font-semibold text-[#090909] hover:bg-white transition"
          >
            Return to Swyft Home
          </Link>
        </div>
      </div>
    );
  }

  const allCategories = award.categories || [];
  const activeCategory =
    activeCategoryId !== "ALL"
      ? allCategories.find((c: any) => c.id === activeCategoryId)
      : null;

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleCategories = (activeCategory ? [activeCategory] : allCategories)
    .map((cat: any, idx: number) => {
      const catIndex = allCategories.findIndex((c: any) => c.id === cat.id);
      const allCatNominees = cat.nominees || [];
      if (!normalizedSearch) {
        return { ...cat, displayIndex: catIndex + 1, nominees: allCatNominees };
      }
      const catMatches = (cat.name || "").toLowerCase().includes(normalizedSearch);
      const matchedNominees = catMatches
        ? allCatNominees
        : allCatNominees.filter((n: any) => (n.name || "").toLowerCase().includes(normalizedSearch));
      return { ...cat, displayIndex: catIndex + 1, nominees: matchedNominees, _hasMatch: catMatches || matchedNominees.length > 0 };
    })
    .filter((cat: any) => !normalizedSearch || cat._hasMatch);

  const isVotingActive = award.votingStatus === "ACTIVE";
  const isNominationOpen = award.nominationStatus === "OPEN";
  const areWinnersPublished = award.areWinnersPublished;

  return (
    <div className="min-h-screen bg-[#090909] text-[#F5F5F5] font-sans selection:bg-[#D6AE58] selection:text-black antialiased">
      {/* Toast Notification */}
      {toast.show && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl px-5 py-3 text-xs font-medium shadow-2xl backdrop-blur-xl transition-all duration-300 animate-in slide-in-from-bottom-3 ${
            toast.type === "success"
              ? "bg-[#171717] border border-[#00D6A0]/40 text-[#00D6A0]"
              : "bg-[#171717] border border-rose-500/40 text-rose-300"
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${toast.type === "success" ? "bg-[#00D6A0]" : "bg-rose-400"}`} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── A. NAVIGATION BAR ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#262626] bg-[#090909]/90 backdrop-blur-md px-6 sm:px-10 lg:px-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#171717] border border-[#262626] text-[#F5F5F5] group-hover:border-[#D6AE58]/50 transition-colors">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 4.7c0-.8.9-1.3 1.6-.9l13 7.5c.7.4.7 1.4 0 1.8l-13 7.5c-.7.4-1.6-.1-1.6-.9v-5.1l5.4-2.4L4 9.8V4.7Z"
                fill="currentColor"
              />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight uppercase text-[#F5F5F5]">SWYFT</span>
            <span className="text-[#333]">/</span>
            <span className="text-[11px] font-semibold tracking-widest uppercase text-[#D6AE58]">AWARDS</span>
          </div>
        </Link>

        <div className="flex items-center gap-4">
          {award.rules && (
            <button
              onClick={() => setIsRulesModalOpen(true)}
              className="hidden sm:inline-block text-xs text-[#A1A1AA] hover:text-[#F5F5F5] transition cursor-pointer"
            >
              Rules & Guidelines
            </button>
          )}

          {isNominationOpen && (
            <Link
              href={`/awards/${award.slug}/nominate`}
              className="inline-flex items-center gap-2 rounded-full bg-[#171717] hover:bg-[#202020] border border-[#D6AE58]/50 hover:border-[#D6AE58] px-4 sm:px-5 py-2 text-xs font-semibold text-[#F5F5F5] transition-all duration-200 shadow-[0_0_15px_rgba(214,174,88,0.1)] group"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#D6AE58] group-hover:scale-125 transition-transform" />
              <span>Nominate Candidate</span>
            </Link>
          )}

          {!isNominationOpen && isVotingActive && (
            <a
              href="#voting-section"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D6AE58] hover:bg-[#e0bc6a] px-4 sm:px-5 py-2 text-xs font-bold text-black transition-all shadow-[0_0_20px_rgba(214,174,88,0.2)]"
            >
              Vote Now ↓
            </a>
          )}
        </div>
      </header>

      {/* ── B. HERO SECTION (EDITORIAL TWO-COLUMN COMPOSITION) ─────────── */}
      <section className="relative border-b border-[#262626] bg-[#090909] overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#D6AE58]/5 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-10 right-1/4 w-80 h-80 bg-[#00D6A0]/5 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            
            {/* LEFT COLUMN: Editorial Presentation */}
            <div className="lg:col-span-7 space-y-6">
              {/* Competition Status Pill */}
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D6AE58]/30 bg-[#D6AE58]/10 px-3.5 py-1 text-[11px] font-semibold text-[#D6AE58] uppercase tracking-wider backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#D6AE58] animate-pulse" />
                {areWinnersPublished
                  ? "Official Ceremony • Winners Published"
                  : isVotingActive
                  ? "Public Voting Active & Verified"
                  : award.votingStatus === "PAUSED"
                  ? "Voting Temporarily Paused"
                  : isNominationOpen
                  ? "Nominations Now Open"
                  : "Competition In Progress"}
              </div>

              {/* Dominant Competition Title */}
              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#F5F5F5] font-['Space_Grotesk',sans-serif] leading-[1.08] break-words">
                {award.title}
              </h1>

              {/* Description */}
              <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-xl font-normal">
                {award.description ||
                  "The official recognition platform celebrating exceptional leaders, creatives, and trailblazers."}
              </p>

              {/* Compact Metadata Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 pb-2 border-y border-[#262626]">
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#71717A]">
                    Organized By
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[#F5F5F5] truncate">
                    {award.organizerName || "Official Committee"}
                  </p>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#71717A]">
                    Voting Price
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[#D6AE58]">
                    ₦{award.pricePerVote} <span className="text-[11px] font-normal text-[#A1A1AA]">/ vote</span>
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#71717A]">
                    Award Categories
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[#F5F5F5]">
                    {award.categories?.length || 0} Honors
                  </p>
                </div>
              </div>

              {/* Refined Nomination Announcement Box (When nominations open) */}
              {isNominationOpen ? (
                <div className="rounded-2xl border border-[#262626] bg-[#171717] p-5 sm:p-6 shadow-xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#D6AE58]/5 rounded-full blur-2xl pointer-events-none" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00D6A0]" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#00D6A0]">
                          Public Nominations Open
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-[#F5F5F5]">
                        Put forward your favorite candidates
                      </h4>
                      <p className="text-xs text-[#A1A1AA] max-w-md">
                        Anyone can nominate candidates across categories with a portrait photo and brief bio in under 60 seconds.
                      </p>
                    </div>
                    <Link
                      href={`/awards/${award.slug}/nominate`}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#F5F5F5] hover:bg-white text-[#090909] font-bold text-xs px-6 py-3 transition-all duration-200 shadow-lg hover:scale-[1.02] flex-shrink-0 cursor-pointer"
                    >
                      Nominate Candidate →
                    </Link>
                  </div>
                </div>
              ) : isVotingActive ? (
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href="#voting-section"
                    className="inline-flex items-center gap-2 rounded-full bg-[#D6AE58] hover:bg-[#e0bc6a] text-black font-bold text-xs px-6 py-3 transition-all shadow-[0_0_20px_rgba(214,174,88,0.2)]"
                  >
                    Cast Your Votes Below ↓
                  </a>
                  {award.rules && (
                    <button
                      onClick={() => setIsRulesModalOpen(true)}
                      className="rounded-full border border-[#262626] bg-[#171717] hover:border-[#383838] px-5 py-3 text-xs font-semibold text-[#A1A1AA] hover:text-[#F5F5F5] transition"
                    >
                      Competition Rules
                    </button>
                  )}
                </div>
              ) : null}
            </div>

            {/* RIGHT COLUMN: Large Competition Artwork / Event Visual */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/5] rounded-3xl overflow-hidden border border-[#262626] bg-[#171717] shadow-2xl flex items-center justify-center group">
                {award.bannerUrl ? (
                  <>
                    <img
                      src={award.bannerUrl}
                      alt={award.title}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-transparent to-transparent opacity-80" />
                    <div className="absolute bottom-6 left-6 right-6">
                      <span className="inline-block text-[10px] font-bold tracking-widest text-[#D6AE58] uppercase">
                        Official Recognition
                      </span>
                      <h3 className="text-lg font-bold text-[#F5F5F5] truncate mt-0.5">
                        {award.title}
                      </h3>
                    </div>
                  </>
                ) : (
                  <div className="relative h-full w-full p-8 flex flex-col justify-between bg-gradient-to-br from-[#1c1c1c] via-[#121212] to-[#0d0d0d]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold tracking-widest uppercase text-[#D6AE58] border border-[#D6AE58]/30 rounded-full px-3 py-1 bg-[#D6AE58]/10">
                        Swyft Awards Official
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#262626] text-[#D6AE58]">
                        🏆
                      </div>
                    </div>

                    <div className="my-auto text-center py-6">
                      <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-b from-[#262626] to-[#171717] border border-[#D6AE58]/30 text-[#D6AE58] shadow-[0_0_30px_rgba(214,174,88,0.15)]">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                          <path d="M4 22h16" />
                          <path d="M10 14.66V17c0 .55-.45 1-1 1H8v4h8v-4h-1c-.55 0-1-.45-1-1v-2.34" />
                          <path d="M6 4h12a2 2 0 0 1 2 2v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V6a2 2 0 0 1 2-2Z" />
                        </svg>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F5F5F5] font-['Space_Grotesk',sans-serif]">
                        {award.title}
                      </h3>
                      <p className="text-xs text-[#A1A1AA] mt-2">
                        Excellence • Distinction • Recognition
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#262626] pt-4 text-[11px] text-[#71717A]">
                      <span>Verified Ballots</span>
                      <span className="font-mono text-[#D6AE58]">₦{award.pricePerVote}/vote</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── C. WINNERS PODIUM VIEW (IF PUBLISHED) ──────────────────────── */}
      {areWinnersPublished && (
        <section className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-16 border-b border-[#262626]">
          <div className="text-center mb-12">
            <span className="inline-block rounded-full bg-[#D6AE58]/10 border border-[#D6AE58]/30 px-3.5 py-1 text-xs font-bold text-[#D6AE58] uppercase tracking-wider">
              Official Ceremony Results
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold mt-3 text-[#F5F5F5] font-['Space_Grotesk',sans-serif]">
              Competition Winners 🏆
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-2 max-w-xl mx-auto">
              Final verified results officially announced by the organizers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {award.categories?.map((cat: any) => {
              const sorted = [...(cat.nominees || [])].sort(
                (a: any, b: any) => (b.voteCount || 0) - (a.voteCount || 0)
              );
              const winner = sorted[0];
              if (!winner || winner.voteCount === 0) return null;

              return (
                <div
                  key={cat.id}
                  className="rounded-3xl border border-[#D6AE58]/40 bg-gradient-to-b from-[#D6AE58]/10 via-[#171717] to-[#121212] p-6 sm:p-7 shadow-xl relative overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-[#262626] pb-4 mb-5">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#D6AE58] tracking-widest">
                        Category Winner
                      </span>
                      <h3 className="text-base font-bold text-[#F5F5F5]">{cat.name}</h3>
                    </div>
                    <span className="rounded-full bg-[#D6AE58] text-black px-3 py-1 text-[11px] font-black uppercase tracking-wider">
                      Winner 👑
                    </span>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="relative h-24 w-24 rounded-2xl overflow-hidden bg-[#1c1c1c] border-2 border-[#D6AE58] flex-shrink-0 shadow-lg">
                      {winner.imageUrl ? (
                        <img src={winner.imageUrl} alt={winner.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-[#71717A]">
                          No Photo
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-lg font-bold text-[#F5F5F5] truncate">{winner.name}</h4>
                      <p className="mt-1 text-xs text-[#A1A1AA] line-clamp-2">
                        {winner.biography || "Celebrated contestant and award recipient."}
                      </p>
                      <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#101010] border border-[#262626] px-3 py-1 text-xs">
                        <span className="text-[#00D6A0] font-bold font-mono">{winner.voteCount}</span>
                        <span className="text-[#71717A]">verified votes</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── D. STATE-AWARE SECTIONS: NOMINATIONS OPEN ─────────────────── */}
      {isNominationOpen && (
        <>
          {/* Section: Award Categories Showcase */}
          <section className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-16 border-b border-[#262626]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#D6AE58]">
                  Open For Submissions
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F5F5] font-['Space_Grotesk',sans-serif] mt-1">
                  Award Categories & Honors
                </h2>
                <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1 max-w-xl">
                  Explore the official categories available for nominations. Click any category to nominate a candidate.
                </p>
              </div>
              <Link
                href={`/awards/${award.slug}/nominate`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6AE58] hover:text-[#e0bc6a] transition self-start sm:self-auto"
              >
                Submit Nomination Form →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {award.categories?.map((cat: any) => (
                <div
                  key={cat.id}
                  className="rounded-2xl border border-[#262626] bg-[#171717] p-5 sm:p-6 flex flex-col justify-between hover:border-[#383838] transition-colors group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                        Honors Category
                      </span>
                      <span className="rounded-full bg-[#101010] border border-[#262626] px-2.5 py-0.5 text-[10px] text-[#A1A1AA]">
                        {cat.nominees?.length || 0} candidates
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#F5F5F5] group-hover:text-[#D6AE58] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-2 text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                      {cat.description || "Open for public nominations. Submit someone exceptional for this award."}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#262626]">
                    <Link
                      href={`/awards/${award.slug}/nominate?category=${cat.id}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1c1c1c] hover:bg-[#242424] border border-[#262626] py-2 text-xs font-semibold text-[#F5F5F5] transition"
                    >
                      Nominate in this Category →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section: How Nominations Work (3-Step Editorial Guide) */}
          <section className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-16 border-b border-[#262626]">
            <div className="text-center max-w-xl mx-auto mb-12">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#D6AE58]">
                Transparent Process
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F5F5] font-['Space_Grotesk',sans-serif] mt-1">
                How Nominations Work
              </h2>
              <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
                A simple, three-step journey from submission to official public recognition.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-[#262626] bg-[#171717] p-6 relative">
                <span className="font-mono text-2xl font-bold text-[#D6AE58]">01</span>
                <h3 className="text-base font-bold text-[#F5F5F5] mt-3">Select Category</h3>
                <p className="mt-2 text-xs text-[#A1A1AA] leading-relaxed">
                  Browse through the competition honors and select the category that best represents your candidate's contributions.
                </p>
              </div>

              <div className="rounded-2xl border border-[#262626] bg-[#171717] p-6 relative">
                <span className="font-mono text-2xl font-bold text-[#D6AE58]">02</span>
                <h3 className="text-base font-bold text-[#F5F5F5] mt-3">Submit Photo & Bio</h3>
                <p className="mt-2 text-xs text-[#A1A1AA] leading-relaxed">
                  Provide candidate information, upload a high-resolution portrait photograph, and share reasons for the nomination.
                </p>
              </div>

              <div className="rounded-2xl border border-[#262626] bg-[#171717] p-6 relative">
                <span className="font-mono text-2xl font-bold text-[#D6AE58]">03</span>
                <h3 className="text-base font-bold text-[#F5F5F5] mt-3">Committee Review & Voting</h3>
                <p className="mt-2 text-xs text-[#A1A1AA] leading-relaxed">
                  Organizers review entries for eligibility. Once approved, voting opens publicly at ₦{award.pricePerVote} per verified ballot.
                </p>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ── E. MAIN VOTING SECTION & VERTICAL CATEGORIES GALLERY ───────── */}
      <main id="voting-section" className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#D6AE58]">
              {isVotingActive ? "Live Verified Voting" : "Candidates Roster"}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F5F5] font-['Space_Grotesk',sans-serif] mt-1">
              Award Categories & Contestants
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
              Scroll down to browse all {allCategories.length} categories or search for a nominee below.
            </p>
          </div>

          {/* Search Nominee or Category */}
          <div className="relative w-full md:w-72">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A]"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search category or nominee..."
              className="w-full rounded-full border border-[#262626] bg-[#141414] pl-10 pr-4 py-2.5 text-xs text-[#F5F5F5] placeholder-[#71717A] outline-none focus:border-[#D6AE58] transition"
            />
          </div>
        </div>

        {/* Optional Category Filter Bar (defaults to All Categories stacked vertically) */}
        {allCategories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar border-b border-[#262626]">
            <button
              onClick={() => setActiveCategoryId("ALL")}
              className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-2 ${
                activeCategoryId === "ALL"
                  ? "bg-[#F5F5F5] text-[#090909] shadow-md"
                  : "bg-[#171717] text-[#A1A1AA] border border-[#262626] hover:text-[#F5F5F5] hover:border-[#383838]"
              }`}
            >
              <span>All Categories</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  activeCategoryId === "ALL" ? "bg-[#090909] text-white" : "bg-[#101010] text-[#71717A]"
                }`}
              >
                {allCategories.length}
              </span>
            </button>
            {allCategories.map((cat: any, idx: number) => {
              const active = cat.id === activeCategoryId;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-2 ${
                    active
                      ? "bg-[#F5F5F5] text-[#090909] shadow-md"
                      : "bg-[#171717] text-[#A1A1AA] border border-[#262626] hover:text-[#F5F5F5] hover:border-[#383838]"
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-60">{String(idx + 1).padStart(2, "0")}</span>
                  <span>{cat.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active ? "bg-[#090909] text-white" : "bg-[#101010] text-[#71717A]"
                    }`}
                  >
                    {cat.nominees?.length || 0}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Vertically Stacked Categories & Nominees */}
        <div className="mt-10 space-y-14">
          {visibleCategories.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#262626] bg-[#121212] p-12 text-center text-[#A1A1AA]">
              {searchQuery ? `No categories or nominees match "${searchQuery}".` : "No categories available in this competition."}
            </div>
          ) : (
            visibleCategories.map((cat: any) => {
              const catNominees = cat.nominees || [];
              const catNum = String(cat.displayIndex || 1).padStart(2, "0");

              return (
                <section key={cat.id} id={`category-${cat.id}`} className="scroll-mt-24">
                  {/* Category Section Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-[#262626]">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#171717] border border-[#D6AE58]/30 font-mono text-xs font-bold text-[#D6AE58]">
                        {catNum}
                      </span>
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold text-[#F5F5F5] font-['Space_Grotesk',sans-serif]">
                          {cat.name}
                        </h3>
                        <p className="text-[11px] text-[#71717A]">
                          {catNominees.length} {catNominees.length === 1 ? "Nominee" : "Nominees"} • ₦{pricePerVote} per vote
                        </p>
                      </div>
                    </div>
                  </div>

                  {catNominees.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-[#262626] bg-[#121212] p-8 text-center text-[#A1A1AA]">
                      <p className="text-sm font-semibold text-[#F5F5F5]">No approved candidates in this category yet.</p>
                      {isNominationOpen && (
                        <Link
                          href={`/awards/${award.slug}/nominate?category=${cat.id}`}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] px-5 py-2 text-xs font-semibold text-[#090909] hover:bg-white transition"
                        >
                          Nominate Candidate in {cat.name} →
                        </Link>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {catNominees.map((candidate: any, nomIdx: number) => {
                        const ballotNumber = String(nomIdx + 1).padStart(2, "0");
                        return (
                          <div
                            key={candidate.id}
                            className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-[#262626] bg-[#171717] hover:border-[#D6AE58]/40 transition-all duration-200 shadow-xl"
                          >
                            <div className="p-5">
                              {/* Candidate Photograph OR Styled Number Picture Graphic */}
                              {candidate.imageUrl ? (
                                <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#101010] border border-[#262626] mb-4">
                                  <img
                                    src={candidate.imageUrl}
                                    alt={candidate.name}
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  />
                                  <div className="absolute top-3 left-3 rounded-full bg-[#090909]/85 backdrop-blur-md px-2.5 py-1 text-[10px] font-mono font-bold text-[#F5F5F5] border border-[#262626]">
                                    #{ballotNumber}
                                  </div>
                                  <div className="absolute bottom-3 right-3 rounded-full bg-[#090909]/85 backdrop-blur-md px-3 py-1 text-[11px] font-mono font-bold text-[#D6AE58] border border-[#262626] shadow-lg">
                                    {candidate.voteCount || 0} votes
                                  </div>
                                </div>
                              ) : (
                                <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-gradient-to-br from-[#1b1811] via-[#121212] to-[#0a0a0a] border border-[#2a2518] mb-4 flex flex-col items-center justify-center select-none">
                                  {/* Subtle decorative corner glow */}
                                  <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-[#D6AE58]/10 blur-2xl" />
                                  <div className="pointer-events-none absolute -bottom-10 -left-10 h-28 w-28 rounded-full bg-[#D6AE58]/5 blur-2xl" />

                                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D6AE58]/80 mb-1">
                                    CONTESTANT
                                  </span>
                                  <span className="font-['Space_Grotesk',sans-serif] text-5xl sm:text-6xl font-bold tracking-tighter text-[#F5F5F5] group-hover:text-[#D6AE58] transition-colors">
                                    #{ballotNumber}
                                  </span>

                                  {/* Verified Vote Count Badge */}
                                  <div className="absolute bottom-3 right-3 rounded-full bg-[#090909]/90 backdrop-blur-md px-3 py-1 text-[11px] font-mono font-bold text-[#D6AE58] border border-[#262626] shadow-lg">
                                    {candidate.voteCount || 0} votes
                                  </div>
                                </div>
                              )}

                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#D6AE58]">
                                {cat.name}
                              </span>
                              <h4 className="text-base font-bold text-[#F5F5F5] truncate mt-0.5">{candidate.name}</h4>
                              <p className="mt-1.5 text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                                {candidate.biography || "Support this candidate by casting your verified vote."}
                              </p>
                            </div>

                            {/* Vote CTA */}
                            <div className="border-t border-[#262626] bg-[#141414] p-4">
                              <button
                                onClick={() =>
                                  handleOpenVoteModal({
                                    ...candidate,
                                    categoryId: cat.id,
                                    categoryName: cat.name,
                                    ballotNumber,
                                  })
                                }
                                disabled={!isVotingActive}
                                className="w-full rounded-full bg-[#F5F5F5] hover:bg-white py-2.5 text-xs font-bold text-[#090909] transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-md"
                              >
                                {isVotingActive ? "Vote for Candidate" : "Voting Unavailable"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      </main>

      {/* ── F. VOTE MODAL (SINGLE STEP POP-UP) ─────────────────────────── */}
      {isVoteModalOpen && selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl border border-[#262626] bg-[#171717] p-6 sm:p-7 shadow-2xl text-[#F5F5F5]">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#D6AE58]">
                  Verified Paid Ballot
                </span>
                <h3 className="text-base font-bold text-[#F5F5F5]">Cast Your Vote</h3>
              </div>
              <button
                onClick={() => setIsVoteModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#101010] text-[#A1A1AA] hover:text-[#F5F5F5] cursor-pointer transition"
              >
                ×
              </button>
            </div>

            {/* Candidate Header */}
            <div className="flex items-center gap-3.5 my-4 p-3.5 rounded-2xl bg-[#101010] border border-[#262626]">
              <div className="h-12 w-12 rounded-xl overflow-hidden bg-gradient-to-br from-[#1b1811] to-[#0a0a0a] border border-[#2a2518] flex-shrink-0">
                {selectedCandidate.imageUrl ? (
                  <img src={selectedCandidate.imageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-mono text-sm font-bold text-[#D6AE58]">
                    #{selectedCandidate.ballotNumber || "01"}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-[#D6AE58] tracking-wider">
                  {selectedCandidate.categoryName || activeCategory?.name}
                </span>
                <p className="text-sm font-bold text-[#F5F5F5] truncate">{selectedCandidate.name}</p>
                <p className="text-[11px] text-[#71717A]">₦{pricePerVote} per vote</p>
              </div>
            </div>

            <form onSubmit={handleVoteSubmit} className="space-y-4">
              {/* Vote Bundles */}
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-2">Select Vote Quantity</label>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 5, 10, 20, 50, 100].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => {
                        setVoteQuantity(qty);
                        setCustomVoteInput("");
                      }}
                      className={`rounded-xl py-2 text-xs font-semibold border transition cursor-pointer ${
                        !customVoteInput && voteQuantity === qty
                          ? "bg-[#F5F5F5] text-[#090909] border-white font-bold"
                          : "bg-[#101010] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F5] hover:border-[#383838]"
                      }`}
                    >
                      {qty} {qty === 1 ? "Vote" : "Votes"}
                    </button>
                  ))}
                  <div className="col-span-2">
                    <input
                      type="number"
                      min={1}
                      placeholder="Custom qty"
                      value={customVoteInput}
                      onChange={(e) => setCustomVoteInput(e.target.value)}
                      className={`w-full rounded-xl border py-2 px-3 text-xs text-center text-[#F5F5F5] focus:outline-none transition ${
                        customVoteInput
                          ? "border-[#D6AE58] bg-[#101010]"
                          : "border-[#262626] bg-[#101010]"
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Calculation Banner */}
              <div className="flex items-center justify-between rounded-xl bg-[#101010] border border-[#262626] p-3">
                <span className="text-xs text-[#A1A1AA]">
                  {currentQuantity} {currentQuantity === 1 ? "Vote" : "Votes"} × ₦{pricePerVote}
                </span>
                <span className="text-base font-mono font-bold text-[#D6AE58]">{formatNaira(totalAmount)}</span>
              </div>

              {/* Voter Details */}
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-[#A1A1AA] mb-1">Your Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tunde Adebayo"
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    className="w-full rounded-xl border border-[#262626] bg-[#101010] px-3.5 py-2 text-xs text-[#F5F5F5] placeholder-[#555] focus:border-[#D6AE58] focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                    Your Email (for receipt)
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. tunde@example.com"
                    value={voterEmail}
                    onChange={(e) => setVoterEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#262626] bg-[#101010] px-3.5 py-2 text-xs text-[#F5F5F5] placeholder-[#555] focus:border-[#D6AE58] focus:outline-none transition"
                  />
                </div>
              </div>

              {/* Pay Button */}
              <button
                type="submit"
                disabled={isSubmittingVote}
                className="w-full rounded-full bg-[#F5F5F5] hover:bg-white py-3 text-xs font-bold text-[#090909] transition disabled:opacity-50 cursor-pointer shadow-lg mt-2"
              >
                {isSubmittingVote ? "Verifying Payment..." : `Pay ${formatNaira(totalAmount)} with Paystack`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── G. CELEBRATION SUCCESS MODAL ──────────────────────────────── */}
      {isSuccessModalOpen && paymentResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in zoom-in duration-200">
          <div className="w-full max-w-sm rounded-3xl border border-[#262626] bg-[#171717] p-7 shadow-2xl text-center text-[#F5F5F5]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D6AE58]/10 text-[#D6AE58] border border-[#D6AE58]/30 mx-auto mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>

            <h3 className="text-lg font-bold">Vote Verified! 🎉</h3>
            <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
              Successfully cast <strong className="text-[#D6AE58]">{paymentResult.votesCast} votes</strong> for{" "}
              <strong className="text-white">{paymentResult.candidateName}</strong>!
            </p>

            <div className="mt-5 rounded-2xl border border-[#262626] bg-[#101010] p-4 text-xs space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-[#71717A]">Amount Paid:</span>
                <span className="font-semibold text-[#F5F5F5]">{formatNaira(paymentResult.totalPaid)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A]">Reference:</span>
                <span className="font-mono text-[10px] text-[#A1A1AA] truncate max-w-[150px]">
                  {paymentResult.reference}
                </span>
              </div>
            </div>

            <button
              onClick={() => setIsSuccessModalOpen(false)}
              className="mt-6 w-full rounded-full bg-[#F5F5F5] hover:bg-white py-2.5 text-xs font-semibold text-[#090909] cursor-pointer transition"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      )}

      {/* ── H. RULES MODAL ────────────────────────────────────────────── */}
      {isRulesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl border border-[#262626] bg-[#171717] p-6 sm:p-8 shadow-2xl text-[#F5F5F5]">
            <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#D6AE58]">
                  Official Governance
                </span>
                <h3 className="text-base font-bold text-[#F5F5F5]">Rules & Guidelines</h3>
              </div>
              <button
                onClick={() => setIsRulesModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#101010] text-[#A1A1AA] hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="mt-4 text-xs text-[#A1A1AA] leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
              {award.rules}
            </div>
            <button
              onClick={() => setIsRulesModalOpen(false)}
              className="mt-6 w-full rounded-full bg-[#F5F5F5] hover:bg-white py-2.5 text-xs font-semibold text-[#090909] transition"
            >
              I Understand
            </button>
          </div>
        </div>
      )}

      {/* ── I. FOOTER WITH SWYFT BRANDING ─────────────────────────────── */}
      <footer className="border-t border-[#262626] bg-[#090909] py-10 px-6 sm:px-10 lg:px-14 text-center">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717A]">
          <div className="flex items-center gap-2">
            <span className="font-bold uppercase tracking-wider text-[#F5F5F5]">SWYFT AWARDS</span>
            <span>•</span>
            <span>Secure Paid Voting & Recognition Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#00D6A0]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00D6A0]" />
              Secured by Paystack
            </span>
            <span>•</span>
            <Link href="/" className="hover:text-[#F5F5F5] transition">
              Powered by Swyft
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
