import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import { useWrappedStore } from '@/store/wrapped-store';
import { api } from '@/utils/apiClient';
import WrappedContainer from '@/components/wrapped/WrappedContainer';
import { dummyWrappedData } from '@/lib/wrapped/dummyData';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';

export default function WrappedPage() {
  const router = useRouter();
  const {
    analysis,
    setAnalysis,
    setHasMinimumActivity,
    setLoading,
    setError,
    reset,
    error,
    hasMinimumActivity,
  } = useWrappedStore();
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    // Check for demo mode immediately
    const isDemo = router.query.demo === 'true';

    if (isDemo) {
      // Load demo data immediately, skip loading screen
      setAnalysis(dummyWrappedData);
      setHasMinimumActivity(true);
      setIsInitialLoad(false);
      setLoading(false);
    } else {
      fetchWrappedData();
    }

    // Cleanup on unmount
    return () => {
      reset();
    };
  }, [router.query.demo]);

  const fetchWrappedData = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log('[Wrapped Debug] Fetching wrapped data...');
      const response = await api.get('/api/wrapped/analysis');
      console.log('[Wrapped Debug] API Response:', response);
      console.log('[Wrapped Debug] response.success:', response.success);
      console.log('[Wrapped Debug] response.hasMinimumActivity:', response.hasMinimumActivity);
      console.log('[Wrapped Debug] response.data exists:', !!response.data);
      console.log('[Wrapped Debug] response.data:', response.data);

      if (response.success) {
        console.log('[Wrapped Debug] Response is successful');

        if (response.hasMinimumActivity && response.data) {
          console.log('[Wrapped Debug] Both conditions passed - setting analysis and hasMinimumActivity to true');
          setAnalysis(response.data);
          setHasMinimumActivity(true);
          console.log('[Wrapped Debug] State updated successfully');
        } else {
          console.log('[Wrapped Debug] Conditions failed:', {
            hasMinimumActivity: response.hasMinimumActivity,
            hasData: !!response.data
          });
          setHasMinimumActivity(false);
        }
      } else {
        console.log('[Wrapped Debug] Response not successful:', response.error);
        setError(response.error || 'Failed to load wrapped data');
      }
    } catch (error: any) {
      console.error('[Wrapped] Error fetching data:', error);
      console.error('[Wrapped Debug] Error details:', {
        message: error.message,
        stack: error.stack,
        response: error.response
      });
      setError(error.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
      setIsInitialLoad(false);
      console.log('[Wrapped Debug] Fetch complete - loading state set to false');
    }
  };

  const handleBackToDashboard = () => {
    router.push('/user-dashboard');
  };

  // Check if demo mode
  const isDemo = router.query.demo === 'true';

  // Loading state (skip for demo)
  if (isInitialLoad && !isDemo) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Head>
          <title>Your Velric Wrapped 2026</title>
          <meta name="description" content="Your year in review on Velric" />
        </Head>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <Loader2 className="w-16 h-16 text-purple-400 animate-spin mx-auto mb-4" />
          <p className="text-white/70 text-lg">Preparing your wrapped...</p>
        </motion.div>
      </div>
    );
  }

  // Error state (skip for demo)
  if (error && !isDemo) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <Head>
          <title>Error - Velric Wrapped</title>
        </Head>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-slate-800/50 backdrop-blur-sm border border-red-500/30 rounded-xl p-8 text-center"
        >
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Oops!</h2>
          <p className="text-white/70 mb-6">{error}</p>
          <button
            onClick={handleBackToDashboard}
            className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2 mx-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  // Log state before rendering decision
  console.log('[Wrapped Debug] Render check:', {
    hasMinimumActivity,
    isDemo,
    analysis: !!analysis,
    willShowAlmostThere: !hasMinimumActivity && !isDemo
  });

  // Insufficient activity state (skip for demo)
  if (!hasMinimumActivity && !isDemo) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <Head>
          <title>Velric Wrapped - Not Enough Activity</title>
        </Head>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-slate-800/50 backdrop-blur-sm border border-purple-500/30 rounded-xl p-8 text-center"
        >
          <div className="w-20 h-20 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-4xl">📊</span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Almost There!</h2>
          <p className="text-white/70 mb-2">
            You need at least 1 completed mission to see your Velric Wrapped.
          </p>
          <p className="text-white/50 text-sm mb-6">
            Keep completing missions and come back soon to see your year in review!
          </p>
          <div className="flex flex-col gap-3 items-center">
            <button
              onClick={() => router.push('/wrapped?demo=true')}
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2 shadow-lg"
            >
              View Demo Wrapped
            </button>
            <button
              onClick={handleBackToDashboard}
              className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Main wrapped experience
  if (!analysis) {
    return null;
  }

  return (
    <>
      <Head>
        <title>Your Velric Wrapped 2026</title>
        <meta
          name="description"
          content="Your year in review - missions completed, skills learned, and achievements unlocked"
        />
      </Head>

      <WrappedContainer />
    </>
  );
}
