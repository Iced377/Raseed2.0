"use client";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { Chrome } from "lucide-react";
import { motion } from "framer-motion";

export default function LoginPage() {
    const handleLogin = async () => {
        try {
            const supabase = createClient();
            await supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: `${location.origin}/auth/callback`,
                },
            });
        } catch (e) {
            alert("Supabase credentials missing! Please check the instructions on the screen.");
        }
    };

    const isConfigured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!isConfigured) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-black text-white p-4">
                <div className="w-full max-w-lg space-y-6 border border-zinc-800 bg-zinc-900/50 p-8 rounded-xl backdrop-blur-xl">
                    <div className="flex items-center gap-3 text-amber-500">
                        <Chrome className="h-6 w-6" />
                        <h2 className="text-xl font-bold">Setup Required</h2>
                    </div>
                    <p className="text-zinc-400">
                        To enable authentication, we need to connect to your Supabase project.
                    </p>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-300">
                        <li>Go to <a href="https://supabase.com/dashboard" target="_blank" className="text-blue-400 hover:underline">supabase.com/dashboard</a></li>
                        <li>Click <strong>New Project</strong></li>
                        <li>Once created, go to <strong>Project Settings &gt; API</strong></li>
                        <li>Copy the <strong>Project URL</strong> and <strong>anon public key</strong></li>
                        <li>Paste them into your <code>.env.local</code> file</li>
                    </ol>
                    <div className="pt-4 border-t border-zinc-800">
                        <p className="text-xs text-zinc-500">I can help you with this if you provide the keys.</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-black text-white p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="w-full max-w-md space-y-8 text-center"
            >
                <div className="space-y-2">
                    <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-br from-white to-zinc-500 bg-clip-text text-transparent">
                        Financial Oracle
                    </h1>
                    <p className="text-zinc-400">Sign in to access your silent guide.</p>
                </div>

                <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-zinc-800" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-black px-2 text-zinc-500">Secure Access</span>
                    </div>
                </div>

                <Button
                    onClick={handleLogin}
                    size="lg"
                    className="w-full bg-white text-black hover:bg-zinc-200 transition-colors font-medium relative overflow-hidden group"
                >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-zinc-100/50 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
                    <Chrome className="mr-2 h-5 w-5" />
                    Sign in with Google
                </Button>
            </motion.div>
        </div>
    );
}
