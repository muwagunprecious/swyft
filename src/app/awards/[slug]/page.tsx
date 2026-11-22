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
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);

  // Modals
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isVoteModalOpen, setIsVoteModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  // Selected Candidate for Voting
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);
  const [voteQuantity, setVoteQuantity] = useState<number>(1);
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
      if (res.data.categories?.length > 0) {
        setActiveCategoryId(res.data.categories[0].id);
      }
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
          const verifyRes = await api.post("/awards/verify-vote-payment", {
            reference: finalRef,
            awardId: award.id,
            categoryId: selectedCandidate.categoryId || activeCategoryId,
            nomineeId: selectedCandidate.id,
            voteQuantity: currentQuantity,
            voterName: voterName.trim(),
            voterEmail: voterEmail.trim(),
          });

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
      <div className="min-h-screen bg-[#0a0a0a] text-white p-6 sm:p-12 flex flex-col items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#333] border-t-white" />
        <p className="mt-4 text-xs text-[#9ca3af]">Loading Award Competition...</p>
      </div>
    );
  }

  if (error || !award) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white p-6 flex flex-col items-center justify-center text-center">
        <div className="rounded-2xl border border-rose-900/40 bg-rose-950/20 p-8 max-w-md">
          <h2 className="text-base font-bold text-rose-300">Award Not Found</h2>
          <p className="mt-2 text-xs text-[#9ca3af]">{error || "This award competition does not exist or has ended."}</p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-[#fafafa] px-5 py-2 text-xs font-semibold text-[#0a0a0a]"
          >
            Go to Swyft Home
          </Link>
        </div>
      </div>
    );
  }

  const activeCategory =
    award.categories?.find((c: any) => c.id === activeCategoryId) || award.categories?.[0];
  const nominees = activeCategory?.nominees || [];
  const isVotingActive = award.votingStatus === "ACTIVE";
  const isNominationOpen = award.nominationStatus === "OPEN";
  const areWinnersPublished = award.areWinnersPublished;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#fafafa] font-sans selection:bg-white selection:text-black">
      {/* Toast */}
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

      {/* TOP NAVBAR */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#262626] bg-[#0a0a0a]/90 backdrop-blur-md px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#171717] border border-[#262626] text-white">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 4.7c0-.8.9-1.3 1.6-.9l13 7.5c.7.4.7 1.4 0 1.8l-13 7.5c-.7.4-1.6-.1-1.6-.9v-5.1l5.4-2.4L4 9.8V4.7Z"
                fill="currentColor"
              />
            </svg>
          </div>
          <span className="font-bold text-sm tracking-tight uppercase">swyft</span>
        </Link>

        <div className="flex items-center gap-3">
          {award.rules && (
            <button
              onClick={() => setIsRulesModalOpen(true)}
              className="text-xs text-[#9ca3af] hover:text-white transition cursor-pointer"
            >
              Rules & Guidelines
            </button>
          )}

          {isNominationOpen && (
            <Link
              href={`/awards/${award.slug}/nominate`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-2 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 transition shadow-sm"
            >
              Nominate Candidate
            </Link>
          )}
        </div>
      </header>

      {/* HERO BANNER */}
      <div className="relative w-full overflow-hidden border-b border-[#262626] bg-[#0d0d0d]">
        {award.bannerUrl && (
          <div className="absolute inset-0 z-0 opacity-20">
            <img src={award.bannerUrl} alt="" className="h-full w-full object-cover blur-md" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/70 to-transparent" />
          </div>
        )}

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 py-10 sm:py-14 text-center">
          {/* Status Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-300 mb-4 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            {areWinnersPublished
              ? "Official Winners Published"
              : isVotingActive
              ? "Voting is Active & Verified"
              : award.votingStatus === "PAUSED"
              ? "Voting is Paused"
              : isNominationOpen
              ? "Nominations Open"
              : "Competition In Progress"}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#fafafa] max-w-3xl mx-auto">
            {award.title}
          </h1>

          <p className="mt-3 text-xs sm:text-sm text-[#9ca3af] max-w-2xl mx-auto leading-relaxed">
            {award.description || "Welcome to the official award competition. Support and vote for your favorite candidates."}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-[#737373]">
            <span>Organized by: <strong className="text-[#fafafa]">{award.organizerName}</strong></span>
            <span>•</span>
            <span>
              Price: <strong className="text-emerald-400">₦{award.pricePerVote}</strong> / vote
            </span>
          </div>

          {/* Quick Nomination CTA banner if nominations are open */}
          {isNominationOpen && (
            <div className="mt-8 mx-auto max-w-md rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-center backdrop-blur-md">
              <p className="text-xs font-semibold text-emerald-300">Public Nominations are Open!</p>
              <p className="mt-0.5 text-[11px] text-emerald-400/80">
                Anyone can nominate candidates with a photo and bio without creating an account.
              </p>
              <Link
                href={`/awards/${award.slug}/nominate`}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-5 py-2 text-xs font-bold text-black hover:bg-emerald-300 transition"
              >
                Submit a Nomination →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* ── WINNERS PODIUM VIEW (IF WINNERS ARE PUBLISHED) ──────────────── */}
      {areWinnersPublished && (
        <section className="max-w-5xl mx-auto px-4 sm:px-8 py-10">
          <div className="text-center mb-8">
            <span className="inline-block rounded-full bg-purple-500/10 border border-purple-500/30 px-3 py-1 text-xs font-bold text-purple-300 uppercase tracking-wider">
              Official Ceremony
            </span>
            <h2 className="text-2xl font-black mt-2 text-[#fafafa]">Competition Winners 🏆</h2>
            <p className="text-xs text-[#9ca3af] mt-1">
              Final verified results officially announced by the organizers.
            </p>
          </div>

          <div className="space-y-8">
            {award.categories?.map((cat: any) => {
              const sorted = [...(cat.nominees || [])].sort(
                (a: any, b: any) => (b.voteCount || 0) - (a.voteCount || 0)
              );
              const winner = sorted[0];

              if (!winner || winner.voteCount === 0) return null;

              return (
                <div
                  key={cat.id}
                  className="rounded-3xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-[#121212] to-[#121212] p-6 sm:p-8"
                >
                  <div className="flex items-center justify-between border-b border-[#262626] pb-4 mb-6">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                        Category Winner
                      </span>
                      <h3 className="text-lg font-bold text-[#fafafa]">{cat.name}</h3>
                    </div>
                    <span className="rounded-full bg-amber-400 text-black px-3 py-1 text-xs font-black uppercase tracking-wider">
                      Winner 👑
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <div className="relative h-28 w-28 rounded-2xl overflow-hidden bg-[#1c1c1c] border-2 border-amber-400 flex-shrink-0 shadow-xl shadow-amber-500/10">
                      {winner.imageUrl ? (
                        <img src={winner.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-[#737373]">
                          No Photo
                        </div>
                      )}
                    </div>

                    <div className="text-center sm:text-left flex-1">
                      <h4 className="text-xl font-black text-[#fafafa]">{winner.name}</h4>
                      <p className="mt-1 text-xs text-[#9ca3af] line-clamp-2 max-w-xl">
                        {winner.biography || "Celebrated contestant and award recipient."}
                      </p>
                      <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#1c1c1c] border border-[#262626] px-3.5 py-1 text-xs">
                        <span className="text-emerald-400 font-bold">{winner.voteCount}</span>
                        <span className="text-[#737373]">verified votes</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── MAIN VOTING SECTION ───────────────────────────────────────── */}
      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-lg font-bold text-[#fafafa]">Award Categories & Contestants</h2>
            <p className="text-xs text-[#9ca3af]">Select a category to view contestants and cast your votes.</p>
          </div>
        </div>

        {/* Category Tabs */}
        {award.categories?.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar border-b border-[#262626]">
            {award.categories.map((cat: any) => {
              const active = cat.id === (activeCategory?.id || "");
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? "bg-[#fafafa] text-[#0a0a0a]"
                      : "bg-[#141414] text-[#9ca3af] border border-[#262626] hover:text-white hover:border-[#383838]"
                  }`}
                >
                  {cat.name} ({cat.nominees?.length || 0})
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#262626] bg-[#111] p-12 text-center text-[#9ca3af]">
            No categories available in this competition.
          </div>
        )}

        {/* Contestants Grid */}
        <div className="mt-8">
          {nominees.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#262626] bg-[#111] p-12 text-center text-[#9ca3af]">
              <p className="text-sm font-semibold">No candidates approved in this category yet.</p>
              {isNominationOpen && (
                <Link
                  href={`/awards/${award.slug}/nominate`}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#fafafa] px-4 py-2 text-xs font-semibold text-[#0a0a0a]"
                >
                  Be the first to nominate a candidate →
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {nominees.map((candidate: any) => (
                <div
                  key={candidate.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#262626] bg-[#121212] transition hover:border-[#383838]"
                >
                  <div className="p-5">
                    {/* Candidate Photo */}
                    <div className="relative h-48 w-full rounded-xl overflow-hidden bg-[#1c1c1c] border border-[#262626] mb-4">
                      {candidate.imageUrl ? (
                        <img
                          src={candidate.imageUrl}
                          alt={candidate.name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-[#737373]">
                          No Photo Provided
                        </div>
                      )}

                      {/* Vote Count Badge */}
                      <div className="absolute bottom-2.5 right-2.5 rounded-full bg-black/80 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-emerald-400 border border-[#333]">
                        {candidate.voteCount || 0} votes
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-[#fafafa] line-clamp-1">{candidate.name}</h3>
                    <p className="mt-1.5 text-xs text-[#9ca3af] line-clamp-3 leading-relaxed">
                      {candidate.biography || "Support this candidate by casting your vote."}
                    </p>
                  </div>

                  {/* Vote CTA */}
                  <div className="border-t border-[#262626] bg-[#141414] p-4">
                    <button
                      onClick={() => handleOpenVoteModal(candidate)}
                      disabled={!isVotingActive}
                      className="w-full rounded-full bg-[#fafafa] py-2.5 text-xs font-semibold text-[#0a0a0a] transition hover:bg-white/90 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isVotingActive ? "Vote for Candidate" : "Voting Unavailable"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* ── VOTE MODAL (SINGLE STEP POP-UP) ───────────────────────────── */}
      {isVoteModalOpen && selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl border border-[#262626] bg-[#121212] p-6 sm:p-7 shadow-2xl text-[#fafafa]">
            {/* Close */}
            <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
              <h3 className="text-base font-bold">Cast Your Vote</h3>
              <button
                onClick={() => setIsVoteModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1c1c1c] text-[#9ca3af] hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Candidate Header */}
            <div className="flex items-center gap-3.5 my-4 p-3 rounded-2xl bg-[#171717] border border-[#222]">
              <div className="h-12 w-12 rounded-xl overflow-hidden bg-[#222] border border-[#333] flex-shrink-0">
                {selectedCandidate.imageUrl ? (
                  <img src={selectedCandidate.imageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-[#737373]">
                    No Photo
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                  {activeCategory?.name}
                </span>
                <p className="text-sm font-bold text-[#fafafa] truncate">{selectedCandidate.name}</p>
                <p className="text-[11px] text-[#737373]">₦{pricePerVote} per vote</p>
              </div>
            </div>

            <form onSubmit={handleVoteSubmit} className="space-y-4">
              {/* Vote Bundles */}
              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-2">Select Vote Quantity</label>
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
                          ? "bg-[#fafafa] text-[#0a0a0a] border-white font-bold"
                          : "bg-[#171717] text-[#9ca3af] border-[#262626] hover:text-white"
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
                      className={`w-full rounded-xl border py-2 px-3 text-xs text-center text-[#fafafa] focus:outline-none transition ${
                        customVoteInput
                          ? "border-emerald-400 bg-[#171717]"
                          : "border-[#262626] bg-[#171717]"
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Calculation Banner */}
              <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3">
                <span className="text-xs text-emerald-300">
                  {currentQuantity} {currentQuantity === 1 ? "Vote" : "Votes"} × ₦{pricePerVote}
                </span>
                <span className="text-base font-extrabold text-emerald-400">{formatNaira(totalAmount)}</span>
              </div>

              {/* Voter Details */}
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-[#9ca3af] mb-1">Your Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tunde Adebayo"
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#9ca3af] mb-1">
                    Your Email (for receipt)
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. tunde@example.com"
                    value={voterEmail}
                    onChange={(e) => setVoterEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                  />
                </div>
              </div>

              {/* Pay Button */}
              <button
                type="submit"
                disabled={isSubmittingVote}
                className="w-full rounded-full bg-[#fafafa] py-3 text-xs font-bold text-[#0a0a0a] transition hover:bg-white/90 disabled:opacity-50 cursor-pointer shadow-lg mt-2"
              >
                {isSubmittingVote ? "Verifying..." : `Pay ${formatNaira(totalAmount)} with Paystack`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── CELEBRATION SUCCESS MODAL ─────────────────────────────────── */}
      {isSuccessModalOpen && paymentResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in zoom-in duration-200">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-500/30 bg-[#121212] p-7 shadow-2xl text-center text-[#fafafa]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mx-auto mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>

            <h3 className="text-lg font-bold">Vote Verified! 🎉</h3>
            <p className="mt-1 text-xs text-[#9ca3af]">
              Successfully added <strong className="text-emerald-400">{paymentResult.votesCast} votes</strong> for{" "}
              <strong className="text-white">{paymentResult.candidateName}</strong>!
            </p>

            <div className="mt-4 rounded-xl border border-[#262626] bg-[#171717] p-3 text-xs space-y-1 text-left">
              <div className="flex justify-between">
                <span className="text-[#737373]">Amount Paid:</span>
                <span className="font-semibold text-[#fafafa]">{formatNaira(paymentResult.totalPaid)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#737373]">Reference:</span>
                <span className="font-mono text-[10px] text-[#9ca3af] truncate max-w-[150px]">
                  {paymentResult.reference}
                </span>
              </div>
            </div>

            <button
              onClick={() => setIsSuccessModalOpen(false)}
              className="mt-6 w-full rounded-full bg-[#fafafa] py-2.5 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90 cursor-pointer"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      )}

      {/* ── RULES MODAL ──────────────────────────────────────────────── */}
      {isRulesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl border border-[#262626] bg-[#121212] p-6 sm:p-8 shadow-2xl text-[#fafafa]">
            <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
              <h3 className="text-base font-bold">Rules & Guidelines</h3>
              <button
                onClick={() => setIsRulesModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1c1c1c] text-[#9ca3af] hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="mt-4 text-xs text-[#9ca3af] leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
              {award.rules}
            </div>
            <button
              onClick={() => setIsRulesModalOpen(false)}
              className="mt-6 w-full rounded-full bg-[#fafafa] py-2.5 text-xs font-semibold text-[#0a0a0a]"
            >
              I Understand
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
