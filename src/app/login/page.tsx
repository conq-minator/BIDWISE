"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BrainCircuit, LogIn, UserCheck, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const {
    user,
    loading,
    firebaseReady,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInAsDemoGuest,
  } = useAuth();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/org-access");
    }
  }, [loading, user, router]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isSignUp) {
        await signUpWithEmail(email, password);
        toast.success("Account created");
      } else {
        await signInWithEmail(email, password);
        toast.success("Signed in");
      }
      router.replace("/org-access");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
      router.replace("/org-access");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google Sign-In failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = async () => {
    setSubmitting(true);
    try {
      await signInAsDemoGuest();
      toast.success("Signed in as Demo Guest");
      router.replace("/org-access");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Guest sign-in failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-6">
      <Card className="w-full max-w-md border-zinc-200 shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg font-semibold">
            Sign in to BidWise
          </CardTitle>
          <CardDescription className="text-xs">
            Persistent-Memory Proposal & RFP Intelligence · Step 1 of 2 (Identity Verification)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!firebaseReady && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>Firebase Configuration Required:</strong> Add your 6{" "}
                <code>NEXT_PUBLIC_FIREBASE_*</code> environment variables to{" "}
                <code>.env.local</code> and restart the dev server.
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={!firebaseReady || submitting}
            onClick={handleGoogle}
          >
            Continue with Google
          </Button>

          <Button
            type="button"
            variant="secondary"
            className="w-full gap-1.5"
            disabled={!firebaseReady || submitting}
            onClick={handleGuest}
          >
            <UserCheck className="h-4 w-4" />
            Demo Guest Access (Instant Judge Login)
          </Button>

          <div className="relative py-1 text-center text-[11px] uppercase tracking-wider text-zinc-400">
            <span className="bg-white px-2">Or with Email</span>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Work Email
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Password
              </label>
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button
              type="submit"
              className="w-full gap-1.5"
              disabled={!firebaseReady || submitting}
            >
              <LogIn className="h-4 w-4" />
              {isSignUp ? "Create Account" : "Sign In"}
            </Button>
          </form>

          <div className="text-center text-xs text-zinc-500">
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="font-medium text-zinc-800 hover:underline"
            >
              {isSignUp
                ? "Already have an account? Sign in"
                : "Need an account? Sign up with email"}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
