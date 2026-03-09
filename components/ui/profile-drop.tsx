"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { CreditCard, LogOut, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./profile";

interface Profile {
    name: string;
    email: string;
    avatar: string;
    subscription?: string;
    model?: string;
}

interface MenuItem {
    label: string;
    value?: string;
    href: string;
    icon: React.ReactNode;
    external?: boolean;
}

const SAMPLE_PROFILE_DATA: Profile = {
    name: "Eugene An",
    email: "eugene@kokonutui.com",
    avatar: "https://ferf1mheo22r9ira.public.blob.vercel-storage.com/profile-mjss82WnWBRO86MHHGxvJ2TVZuyrDv.jpeg",
    subscription: "PRO",
    model: "Gemini 2.0 Flash",
};

interface ProfileDropdownProps extends React.HTMLAttributes<HTMLDivElement> {
    data?: Profile;
    showTopbar?: boolean;
    onLogout?: () => void;
    onProfileClick?: () => void;
}

export default function ProfileDropdown({
    data = SAMPLE_PROFILE_DATA,
    className,
    onLogout,
    onProfileClick,
    ...props
}: ProfileDropdownProps) {
    const menuItems: MenuItem[] = [
        {
            label: "Profile",
            href: onProfileClick ? "#" : "/profile",
            icon: <User className="w-4 h-4" />,
        },
        ...(data.subscription ? [{
            label: "Subscription",
            value: data.subscription,
            href: "#",
            icon: <CreditCard className="w-4 h-4" />,
        }] : []),
    ];

    return (
        <div className={cn("relative", className)} {...props}>
            <DropdownMenu>
                <div className="group relative">
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className="flex items-center gap-16 p-3 rounded-2xl bg-[#1C1C1E] border border-white/10 hover:border-white/20 hover:bg-white/5 transition-all duration-200 focus:outline-none"
                        >
                            <div className="text-left flex-1">
                                <div className="text-sm font-medium text-white tracking-tight leading-tight">
                                    {data.name}
                                </div>
                                <div className="text-xs text-gray-400 tracking-tight leading-tight">
                                    {data.email}
                                </div>
                            </div>
                            <div className="relative">
                                <div className="w-10 h-10 rounded-full p-0.5">
                                    <div className="w-full h-full rounded-full overflow-hidden bg-[#0D0D0D]">
                                        <Image
                                            src={data.avatar}
                                            alt={data.name}
                                            width={36}
                                            height={36}
                                            className="w-full h-full object-cover rounded-full"
                                        />
                                    </div>
                                </div>
                            </div>
                        </button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent
                        align="end"
                        sideOffset={4}
                        className="w-64 p-2 bg-[#1C1C1E]/95 backdrop-blur-sm border border-white/10 rounded-2xl shadow-xl shadow-black/40
                    data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 origin-top-right"
                    >
                        <div className="space-y-1">
                            {menuItems.map((item) => (
                                <DropdownMenuItem key={item.label} asChild>
                                    <Link
                                        href={item.href}
                                        onClick={(e) => {
                                            if (item.label === "Profile" && onProfileClick) {
                                                e.preventDefault();
                                                onProfileClick();
                                            }
                                        }}
                                        className="flex items-center p-3 hover:bg-white/10 rounded-xl transition-all duration-200 cursor-pointer group border border-transparent hover:border-white/20"
                                    >
                                        <div className="flex items-center gap-2 flex-1">
                                            {item.icon}
                                            <span className="text-sm font-medium text-white tracking-tight leading-tight whitespace-nowrap group-hover:text-purple-300 transition-colors">
                                                {item.label}
                                            </span>
                                        </div>
                                        <div className="flex-shrink-0 ml-auto">
                                            {item.value && (
                                                <span
                                                    className={cn(
                                                        "text-xs font-medium rounded-md py-1 px-2 tracking-tight",
                                                        item.label === "Model"
                                                            ? "text-blue-300 bg-blue-500/20 border border-blue-500/30"
                                                            : "text-purple-300 bg-purple-500/20 border border-purple-500/30"
                                                    )}
                                                >
                                                    {item.value}
                                                </span>
                                            )}
                                        </div>
                                    </Link>
                                </DropdownMenuItem>
                            ))}
                        </div>

                        <DropdownMenuSeparator className="my-3 bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                        <DropdownMenuItem asChild>
                            <button
                                type="button"
                                onClick={onLogout}
                                className="w-full flex items-center gap-3 p-3 duration-200 bg-red-500/20 rounded-xl hover:bg-red-500/30 cursor-pointer border border-transparent hover:border-red-500/30 transition-all group"
                            >
                                <LogOut className="w-4 h-4 text-red-300 group-hover:text-red-200" />
                                <span className="text-sm font-medium text-red-300 group-hover:text-red-200">
                                    Sign Out
                                </span>
                            </button>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </div>
            </DropdownMenu>
        </div>
    );
}
