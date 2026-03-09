"use client";

import { Skeleton } from "@/components/ui/Skeleton";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { motion } from "framer-motion";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
};

export function StatCardSkeleton() {
  return (
    <motion.div variants={itemVariants}>
      <Card className="bg-gradient-to-br from-purple-500/10 to-transparent border-white/10 backdrop-blur-sm">
        <CardHeader>
          <Skeleton className="h-4 w-32 mb-3" />
          <Skeleton className="h-12 w-24 mb-4" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16" />
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-2 border-t border-white/5 pt-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-32" />
        </CardFooter>
      </Card>
    </motion.div>
  );
}

export function ChartSkeleton() {
  return (
    <motion.div variants={itemVariants}>
      <Card className="bg-gradient-to-br from-purple-500/5 to-transparent border-white/10 backdrop-blur-sm">
        <CardHeader>
          <Skeleton className="h-6 w-40 mb-2" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Simulate bar chart loading */}
            <div className="flex items-end gap-2 h-48">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="flex-1"
                  style={{ height: `${Math.random() * 100 + 40}px` }}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function RecentPlacementsSkeleton() {
  return (
    <motion.div variants={itemVariants}>
      <Card className="bg-gradient-to-br from-purple-500/5 to-transparent border-white/10 backdrop-blur-sm">
        <CardHeader>
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Simulate table rows */}
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function DashboardSkeleton() {
  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Breadcrumb Skeleton */}
      <motion.div className="mb-4" variants={itemVariants}>
        <Skeleton className="h-6 w-48" />
      </motion.div>

      {/* Title Skeleton */}
      <motion.div variants={itemVariants}>
        <Skeleton className="h-8 w-64 mb-6" />
      </motion.div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <ChartSkeleton key={i} />
        ))}
      </div>

      {/* Recent Placements */}
      <RecentPlacementsSkeleton />
    </motion.div>
  );
}
