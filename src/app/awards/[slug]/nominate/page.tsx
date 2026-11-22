"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";

export default function PublicNominationPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [award, setAward] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Form Fields
  const [categoryId, setCategoryId] = useState("");
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeBio, setNomineeBio] = useState("");
  const [nomineeEmail, setNomineeEmail] = useState("");
  const [nominatorName, setNominatorName] = useState("");
  const [nominatorContact, setNominatorContact] = useState("");
  const [candidatePhotoBase64, setCandidatePhotoBase64] = useState<string | null>(null);
  const [candidatePhotoPreview, setCandidatePhotoPreview] = useState<string | null>(null);

  // States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  const fetchAward = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/awards/public/${slug}`);
      setAward(res.data);
      if (res.data.categories?.length > 0) {
        const queryCat =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("category")
            : null;
        if (queryCat && res.data.categories.some((c: any) => c.id === queryCat)) {
          setCategoryId(queryCat);
        } else {
          setCategoryId(res.data.categories[0].id);
        }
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
    }
  }, [slug]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setFormError("Candidate photograph must be under 10MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvt) => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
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
          const compressed = canvas.toDataURL("image/jpeg", 0.85);
          setCandidatePhotoBase64(compressed);
          setCandidatePhotoPreview(compressed);
        } else {
          setCandidatePhotoBase64(uploadEvt.target?.result as string);
          setCandidatePhotoPreview(uploadEvt.target?.result as string);
        }
      };
      img.src = uploadEvt.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomineeName.trim()) {
      setFormError("Nominee name is required.");
      return;
    }
    if (!nominatorName.trim()) {
      setFormError("Your name (nominator) is required.");
      return;
    }
    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }

    setIsSubmitting(true);
    setFormError("");

    try {
      await api.post(`/awards/public/${slug}/nominate`, {
        categoryId,
        nomineeName: nomineeName.trim(),
        nomineeImageUrl: candidatePhotoBase64 || undefined,
        nomineeBio: nomineeBio.trim() || undefined,
        nomineeEmail: nomineeEmail.trim() || undefined,
        nominatorName: nominatorName.trim(),
        nominatorContact: nominatorContact.trim() || undefined,
      });

      setIsSuccessModalOpen(true);
    } catch (err: any) {
      console.error("Nomination submission error:", err);
      setFormError(err.response?.data?.message || "Failed to submit candidate nomination.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setNomineeName("");
    setNomineeBio("");
    setNomineeEmail("");
    setCandidatePhotoBase64(null);
    setCandidatePhotoPreview(null);
    setIsSuccessModalOpen(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white p-6 flex flex-col items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#333] border-t-white" />
        <p className="mt-3 text-xs text-[#9ca3af]">Loading nomination page...</p>
      </div>
    );
  }

  if (error || !award) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white p-6 flex flex-col items-center justify-center text-center">
        <div className="rounded-2xl border border-rose-900/40 bg-rose-950/20 p-8 max-w-md">
          <h2 className="text-base font-bold text-rose-300">Award Not Found</h2>
          <p className="mt-2 text-xs text-[#9ca3af]">{error || "This award competition does not exist."}</p>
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

  const isNominationOpen = award.nominationStatus === "OPEN";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#fafafa] font-sans selection:bg-white selection:text-black">
      {/* Top Navbar */}
      <header className="flex h-16 items-center justify-between border-b border-[#262626] bg-[#0a0a0a]/90 backdrop-blur-md px-4 sm:px-8">
        <Link href={`/awards/${award.slug}`} className="flex items-center gap-2 text-xs text-[#9ca3af] hover:text-white transition">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back to Competition Page
        </Link>

        <span className="text-xs font-bold text-[#fafafa] truncate max-w-xs">{award.title}</span>
      </header>

      {/* Main Container */}
      <main className="max-w-xl mx-auto px-4 py-10 sm:py-14">
        {/* Header */}
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-300 mb-3">
            Public Nomination Form
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#fafafa]">
            Nominate a Candidate
          </h1>
          <p className="mt-2 text-xs text-[#9ca3af]">
            Submit a candidate for <strong className="text-white">{award.title}</strong>. No account required.
          </p>
        </div>

        {!isNominationOpen ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-8 text-center text-[#fafafa]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mx-auto mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-amber-300">Nominations are Closed</h3>
            <p className="mt-1 text-xs text-[#9ca3af]">
              The nomination phase for this award has concluded. Please visit the public competition page to view active candidates.
            </p>
            <Link
              href={`/awards/${award.slug}`}
              className="mt-6 inline-flex rounded-full bg-[#fafafa] px-5 py-2 text-xs font-semibold text-[#0a0a0a]"
            >
              View Competition & Vote
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-[#262626] bg-[#121212] p-6 sm:p-8 shadow-2xl space-y-5"
          >
            {formError && (
              <div className="rounded-xl border border-rose-900/40 bg-rose-950/20 p-3.5 text-xs text-rose-300">
                {formError}
              </div>
            )}

            {/* Category Dropdown */}
            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                Award Category <span className="text-rose-400">*</span>
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
              >
                {award.categories?.map((cat: any) => (
                  <option key={cat.id} value={cat.id} className="bg-[#171717]">
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Nominee Full Name */}
            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                Candidate Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Adebayo Emmanuel"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none"
              />
            </div>

            {/* Candidate Photograph Upload */}
            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">Candidate Photograph</label>
              <div className="relative flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#333] bg-[#171717] p-4 text-center hover:border-[#555] transition">
                {candidatePhotoPreview ? (
                  <div className="relative w-36 h-36 rounded-2xl overflow-hidden group border border-[#333]">
                    <img src={candidatePhotoPreview} alt="Candidate" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setCandidatePhotoBase64(null);
                        setCandidatePhotoPreview(null);
                      }}
                      className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/80 text-white hover:bg-rose-600 transition"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center cursor-pointer w-full py-4">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="1.5">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span className="mt-2 text-xs font-medium text-[#fafafa]">Upload candidate photo</span>
                    <span className="text-[10px] text-[#737373]">PNG, JPG up to 10MB</span>
                    <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                  </label>
                )}
              </div>
            </div>

            {/* Nominee Bio / Justification */}
            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                Biography & Achievements
              </label>
              <textarea
                rows={3}
                placeholder="Why should this candidate win this award? Briefly describe their impact, achievements, or skills..."
                value={nomineeBio}
                onChange={(e) => setNomineeBio(e.target.value)}
                className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none"
              />
            </div>

            {/* Nominee Email (optional) */}
            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                Candidate Contact (Email or Phone, optional)
              </label>
              <input
                type="text"
                placeholder="e.g. adebayo@gmail.com or 08012345678"
                value={nomineeEmail}
                onChange={(e) => setNomineeEmail(e.target.value)}
                className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none"
              />
            </div>

            {/* Nominator Information */}
            <div className="pt-3 border-t border-[#262626] space-y-4">
              <span className="text-[11px] uppercase font-bold text-[#737373] tracking-wider">
                Your Information (Nominator)
              </span>

              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                  Your Full Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chisom Okoye"
                  value={nominatorName}
                  onChange={(e) => setNominatorName(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9ca3af] mb-1.5">
                  Your Contact (Phone or Email)
                </label>
                <input
                  type="text"
                  placeholder="e.g. chisom@example.com"
                  value={nominatorContact}
                  onChange={(e) => setNominatorContact(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#171717] px-3.5 py-2.5 text-xs text-[#fafafa] placeholder-[#555] focus:border-[#fafafa] focus:outline-none"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-full bg-[#fafafa] py-3 text-xs font-bold text-[#0a0a0a] transition hover:bg-white/90 disabled:opacity-50 cursor-pointer shadow-lg mt-2"
            >
              {isSubmitting ? "Submitting Nomination..." : "Submit Nomination"}
            </button>
          </form>
        )}
      </main>

      {/* ── SUCCESS POP-UP MODAL ──────────────────────────────────────── */}
      {isSuccessModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in zoom-in duration-200">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-500/30 bg-[#121212] p-7 shadow-2xl text-center text-[#fafafa]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mx-auto mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>

            <h3 className="text-lg font-bold">Nomination Received! 🎉</h3>
            <p className="mt-2 text-xs text-[#9ca3af] leading-relaxed">
              Thank you for nominating <strong className="text-white">{nomineeName}</strong>! The competition organizer
              will review your submission. Once approved, the candidate will appear on the voting roster.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={handleResetForm}
                className="w-full rounded-full border border-[#262626] bg-[#171717] py-2.5 text-xs font-semibold text-[#fafafa] hover:bg-[#222]"
              >
                Nominate Another Candidate
              </button>
              <Link
                href={`/awards/${award.slug}`}
                className="w-full rounded-full bg-[#fafafa] py-2.5 text-xs font-semibold text-[#0a0a0a] hover:bg-white/90"
              >
                Go to Award Competition
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
