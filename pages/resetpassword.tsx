import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { motion } from "framer-motion";
import { getPooledAnonClient } from "@/lib/pooledAnonClient";
import { useSnackbar } from "@/hooks/useSnackbar";

// ✅ Public Supabase client
const supabase = getPooledAnonClient();

export default function ResetPassword() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isValidLink, setIsValidLink] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);

  // 🔐 Verify recovery session
  useEffect(() => {
    if (done) return;

    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setIsValidLink(false);
        showSnackbar("Reset link is invalid or expired", "error");
      } else {
        setIsValidLink(true);
      }
    };

    checkSession();
  }, [showSnackbar, done]);

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (password.length < 8) {
      showSnackbar("Password must be at least 8 characters", "error");
      return;
    }

    if (password !== confirmPassword) {
      showSnackbar("Passwords do not match", "error");
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        showSnackbar(error.message, "error");
        return;
      }

        setDone(true);
      showSnackbar("Password updated successfully!", "success");

      await supabase.auth.signOut();
      
        setTimeout(() => {
          router.push("/login");
      }, 1500);

    } catch (err: any) {
      showSnackbar(err.message || "Failed to reset password", "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0D0D0D] text-white flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[#1C1C1E] w-full max-w-md p-8 rounded-2xl"
      >
        <h1 className="text-3xl font-bold text-center mb-4">
          Reset Password
        </h1>

        {isValidLink === false ? (
          <div className="text-center">
            <p className="text-red-400 mb-4">
              This reset link is invalid or expired.
            </p>
            <Link href="/forgotpassword" className="text-purple-400 underline">
              Request a new link
            </Link>
          </div>
        ) : done ? (
          <p className="text-green-400 text-center">
            Password updated! Redirecting…
          </p>
        ) : isValidLink ? (
          <form onSubmit={updatePassword}>
            <input
              type="password"
              placeholder="New password"
              className="w-full mb-4 px-4 py-3 rounded-lg bg-[#2A2A2E]"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              required
            />
            <input
              type="password"
              placeholder="Confirm password"
              className="w-full mb-4 px-4 py-3 rounded-lg bg-[#2A2A2E]"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading}
              required
            />
            <button
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-purple-600 to-cyan-400 py-3 rounded-lg"
            >
              {isLoading ? "Updating…" : "Update Password"}
            </button>
          </form>
        ) : null}

        <p className="text-center text-sm mt-6">
          Back to <Link href="/login">Login</Link>
        </p>
      </motion.div>
    </main>
  );
}
