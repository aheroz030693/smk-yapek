/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { 
  ScreenTab, 
  NewsItem, 
  PPDBApplicant, 
  SchoolIdentity, 
  HeadmasterProfile, 
  AlumniTestimonial,
  DailyTraffic,
  TrafficSource,
  TopPageTraffic,
  VisitorLog,
  AdminUser,
  ActivityGalleryItem
} from './types';
import { 
  NEWS_LIST, 
  INITIAL_APPLICANTS, 
  SCHOOL_INFO, 
  INITIAL_HEADMASTER_PROFILE, 
  ALUMNI_TESTIMONIALS,
  INITIAL_DAILY_TRAFFIC,
  INITIAL_TRAFFIC_SOURCES,
  INITIAL_TOP_PAGES,
  INITIAL_VISITOR_LOGS,
  INITIAL_ADMIN_USERS,
  INITIAL_ACTIVITY_GALLERY
} from './data/schoolData';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeScreen } from './components/screens/HomeScreen';
import { MajorsScreen } from './components/screens/MajorsScreen';
import { PPDBScreen } from './components/screens/PPDBScreen';
import { SIAScreen } from './components/screens/SIAScreen';
import { BKKScreen } from './components/screens/BKKScreen';
import { ContactScreen } from './components/screens/ContactScreen';
import { AdminScreen } from './components/screens/AdminScreen';
import { ArticleDetailModal } from './components/ArticleDetailModal';
import { YagoAssistantModal } from './components/YagoAssistantModal';
import { PhpSourceDownloadModal } from './components/PhpSourceDownloadModal';
import { SESSION_IDLE_TIMEOUT_MS } from './utils/security';
import { useFirebase } from './contexts/FirebaseContext';
import {
  fetchPublicPortalData,
  fetchAdminCollections,
  saveSchoolIdentityToFirestore,
  saveHeadmasterToFirestore,
  syncNewsToFirestore,
  syncApplicantsToFirestore,
  syncTestimonialsToFirestore,
  syncGalleryToFirestore,
  syncAdminsToFirestore,
  submitPublicTestimonial,
  dispatchFirestoreSyncedEvent,
} from './services/firebaseService';
import {
  saveStudentRoster,
  saveAllAttendanceRecords,
  savePromotionHistory,
  saveWaSettings,
  saveWaLogs,
} from './data/attendanceData';
import { Sparkles, ArrowUp, ShieldAlert, X } from 'lucide-react';

const stripAdminPassword = (user: AdminUser): AdminUser => {
  const { password: _password, ...safeUser } = user;
  return safeUser;
};

export default function App() {
  const [currentTab, setCurrentTab] = useState<ScreenTab>('home');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);
  const [isPhpDownloadOpen, setIsPhpDownloadOpen] = useState<boolean>(false);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);

  // Dynamic news state with view tracking
  const [newsList, setNewsList] = useState<NewsItem[]>(NEWS_LIST);
  const [applicants, setApplicants] = useState<PPDBApplicant[]>(() => {
    try {
      const saved = localStorage.getItem('smk_yapek_ppdb_applicants_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_APPLICANTS;
  });

  const { authReady, isFirestoreAdmin, setSyncState, signOutFirebase } = useFirebase();

  const runFirestoreWrite = useCallback(
    (label: string, task: Promise<unknown>) => {
      if (!isFirestoreAdmin) return;
      setSyncState('syncing', `Menyimpan ${label} ke Cloud Firestore...`);
      task
        .then(() => {
          setSyncState('synced', `${label} tersimpan di Cloud Firestore.`);
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setSyncState('error', `Gagal menyimpan ${label} ke Firestore: ${msg.slice(0, 140)}`);
        });
    },
    [isFirestoreAdmin, setSyncState]
  );

  const handleUpdateApplicants = (updated: PPDBApplicant[]) => {
    const prev = applicants;
    setApplicants(updated);
    try {
      localStorage.setItem('smk_yapek_ppdb_applicants_v2', JSON.stringify(updated));
    } catch {
      // ignore
    }
    runFirestoreWrite('data PPDB', syncApplicantsToFirestore(prev, updated));
  };
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);

  // CMS Dynamic State
  const [schoolInfo, setSchoolInfo] = useState<SchoolIdentity>(() => {
    try {
      const saved = localStorage.getItem('smk_yapek_school_info');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    return SCHOOL_INFO;
  });

  const handleUpdateSchoolInfo = (updated: SchoolIdentity) => {
    setSchoolInfo(updated);
    try {
      localStorage.setItem('smk_yapek_school_info', JSON.stringify(updated));
    } catch {
      // ignore
    }
    runFirestoreWrite('identitas sekolah', saveSchoolIdentityToFirestore(updated));
  };
  const [headmaster, setHeadmaster] = useState<HeadmasterProfile>(INITIAL_HEADMASTER_PROFILE);
  const [testimonials, setTestimonials] = useState<AlumniTestimonial[]>(ALUMNI_TESTIMONIALS);
  const [activityGallery, setActivityGallery] = useState<ActivityGalleryItem[]>(() => {
    try {
      const saved = localStorage.getItem('smk_yapek_activity_gallery');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    return INITIAL_ACTIVITY_GALLERY;
  });

  const handleUpdateActivityGallery = (updated: ActivityGalleryItem[]) => {
    const prev = activityGallery;
    setActivityGallery(updated);
    try {
      localStorage.setItem('smk_yapek_activity_gallery', JSON.stringify(updated));
    } catch {
      // ignore
    }
    runFirestoreWrite('galeri kegiatan', syncGalleryToFirestore(prev, updated));
  };

  const handleUpdateNews = (updated: NewsItem[]) => {
    const prev = newsList;
    setNewsList(updated);
    runFirestoreWrite('berita', syncNewsToFirestore(prev, updated));
  };

  const handleUpdateHeadmaster = (updated: HeadmasterProfile) => {
    setHeadmaster(updated);
    runFirestoreWrite('profil kepala sekolah', saveHeadmasterToFirestore(updated));
  };

  const handleUpdateTestimonials = (updated: AlumniTestimonial[]) => {
    const prev = testimonials;
    setTestimonials(updated);
    runFirestoreWrite('testimoni alumni', syncTestimonialsToFirestore(prev, updated));
  };

  const handlePPDBSubmitted = (newApplicant: PPDBApplicant) => {
    setApplicants((prev) => {
      const next = [newApplicant, ...prev.filter((a) => a.id !== newApplicant.id)];
      try {
        localStorage.setItem('smk_yapek_ppdb_applicants_v2', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  
  // Analytics & Traffic State
  const [trafficData, setTrafficData] = useState<DailyTraffic[]>(INITIAL_DAILY_TRAFFIC);
  const [trafficSources, setTrafficSources] = useState<TrafficSource[]>(INITIAL_TRAFFIC_SOURCES);
  const [topPages, setTopPages] = useState<TopPageTraffic[]>(INITIAL_TOP_PAGES);
  const [visitorLogs, setVisitorLogs] = useState<VisitorLog[]>(INITIAL_VISITOR_LOGS);

  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // Admin Authentication State (password stripped before persisting)
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => {
    try {
      const saved = localStorage.getItem('smk_yapek_admin_session');
      if (saved) {
        return stripAdminPassword(JSON.parse(saved) as AdminUser);
      }
    } catch {
      // ignore parsing error
    }
    return null;
  });

  // Admin Users & RBAC State
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(() => {
    try {
      const saved = localStorage.getItem('smk_yapek_admin_users');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return INITIAL_ADMIN_USERS;
  });

  const handleUpdateAdminUsers = (updated: AdminUser[]) => {
    const prev = adminUsers;
    setAdminUsers(updated);
    try {
      localStorage.setItem('smk_yapek_admin_users', JSON.stringify(updated.map(stripAdminPassword)));
    } catch {
      // ignore
    }
    runFirestoreWrite('akun admin', syncAdminsToFirestore(prev, updated));

    // Sync logged-in session if current admin was edited (never persist password)
    if (adminUser) {
      const matched = updated.find((u) => u.id === adminUser.id);
      if (matched) {
        const safeMatched = stripAdminPassword(matched);
        setAdminUser(safeMatched);
        try {
          localStorage.setItem('smk_yapek_admin_session', JSON.stringify(safeMatched));
        } catch {
          // ignore
        }
      }
    }
  };

  const refreshPublicFromFirestore = useCallback(async () => {
    const data = await fetchPublicPortalData();
    if (data.schoolInfo) {
      setSchoolInfo(data.schoolInfo);
      try {
        localStorage.setItem('smk_yapek_school_info', JSON.stringify(data.schoolInfo));
      } catch {
        // ignore
      }
    }
    if (data.headmaster) setHeadmaster(data.headmaster);
    if (data.newsList && data.newsList.length > 0) setNewsList(data.newsList);
    if (data.testimonials && data.testimonials.length > 0) setTestimonials(data.testimonials);
    if (data.galleryItems && data.galleryItems.length > 0) {
      setActivityGallery(data.galleryItems);
      try {
        localStorage.setItem('smk_yapek_activity_gallery', JSON.stringify(data.galleryItems));
      } catch {
        // ignore
      }
    }
    return data;
  }, []);

  const refreshAdminFromFirestore = useCallback(async () => {
    if (!isFirestoreAdmin) {
      await refreshPublicFromFirestore();
      return {
        publicOnly: true,
        totalPulled: 0,
      };
    }
    setSyncState('syncing', 'Menarik data terbaru dari Cloud Firestore...');
    try {
      const [_, data] = await Promise.all([
        refreshPublicFromFirestore(),
        fetchAdminCollections(),
      ]);
      if (data.applicants.length > 0) {
        setApplicants(data.applicants);
        try {
          localStorage.setItem('smk_yapek_ppdb_applicants_v2', JSON.stringify(data.applicants));
        } catch {
          // ignore
        }
      }
      if (data.allNews.length > 0) setNewsList(data.allNews);
      if (data.allTestimonials.length > 0) setTestimonials(data.allTestimonials);
      if (data.admins.length > 0) {
        const safeAdmins = data.admins.map(stripAdminPassword);
        setAdminUsers(safeAdmins);
        try {
          localStorage.setItem('smk_yapek_admin_users', JSON.stringify(safeAdmins));
        } catch {
          // ignore
        }
      }
      if (data.students.length > 0) saveStudentRoster(data.students);
      if (data.attendance.length > 0) saveAllAttendanceRecords(data.attendance);
      if (data.promotions.length > 0) savePromotionHistory(data.promotions);
      if (data.waSettings) saveWaSettings(data.waSettings);
      if (data.waLogs.length > 0) saveWaLogs(data.waLogs);
      dispatchFirestoreSyncedEvent();
      const totalPulled =
        data.applicants.length +
        data.allNews.length +
        data.allTestimonials.length +
        data.students.length +
        data.attendance.length +
        data.promotions.length +
        data.waLogs.length +
        data.admins.length;
      setSyncState('synced', `Tersinkronisasi (${totalPulled} dokumen admin dimuat).`);
      return {
        publicOnly: false,
        totalPulled,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSyncState('error', `Gagal membaca Cloud Firestore: ${msg.slice(0, 140)}`);
      throw err;
    }
  }, [isFirestoreAdmin, refreshPublicFromFirestore, setSyncState]);

  // Hydrate public portal content from Cloud Firestore on startup
  useEffect(() => {
    void refreshPublicFromFirestore();
  }, [refreshPublicFromFirestore]);

  // Hydrate protected admin collections when Firebase Auth Admin is verified
  useEffect(() => {
    if (!authReady || !isFirestoreAdmin) return;
    void refreshAdminFromFirestore().catch(() => {
      // Keep cached/local data visible if Firestore read fails
    });
  }, [authReady, isFirestoreAdmin, refreshAdminFromFirestore]);

  // Auto-logout admin session after 30 minutes of inactivity
  useEffect(() => {
    if (!adminUser) return;
    let timeoutId: number;

    const resetIdleTimer = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        setAdminUser(null);
        void signOutFirebase();
        try {
          localStorage.removeItem('smk_yapek_admin_session');
        } catch {
          // ignore
        }
        setSessionNotice('Sesi admin Anda berakhir otomatis karena tidak aktif selama 30 menit demi keamanan akun.');
      }, SESSION_IDLE_TIMEOUT_MS);
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      window.clearTimeout(timeoutId);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [adminUser, signOutFirebase]);

  // Sync dark mode with root HTML element
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Handle scroll to top listener
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (tab: ScreenTab) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Track tab visits in Top Pages analytics
    const targetPath = `/${tab === 'home' ? '' : tab}`;
    setTopPages((prev) =>
      prev.map((page) =>
        page.path === targetPath ? { ...page, views: page.views + 1 } : page
      )
    );
  };

  // Open article, increment view count, and show reader modal
  const handleOpenArticle = (articleId: string) => {
    setSelectedArticleId(articleId);
    setNewsList((prev) =>
      prev.map((item) => {
        if (item.id === articleId) {
          return { ...item, views: item.views + 1 };
        }
        return item;
      })
    );
  };

  // Admin Auth Handlers
  const handleLoginSuccess = (user: AdminUser) => {
    const safeUser = stripAdminPassword(user);
    setSessionNotice(null);
    setAdminUser(safeUser);
    try {
      localStorage.setItem('smk_yapek_admin_session', JSON.stringify(safeUser));
    } catch {
      // localStorage may fail in sandboxed iframes
    }
  };

  const handleLogoutAdmin = () => {
    setAdminUser(null);
    void signOutFirebase();
    try {
      localStorage.removeItem('smk_yapek_admin_session');
    } catch {
      // ignore
    }
  };

  // Handle new testimonial submitted from frontend
  const handleSubmitTestimonial = (newTestimonial: AlumniTestimonial) => {
    setTestimonials((prev) => [newTestimonial, ...prev]);
    void submitPublicTestimonial(newTestimonial).catch(() => {});
  };

  // Refresh or simulate new visitor activity in traffic
  const handleRefreshTraffic = () => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newLog: VisitorLog = {
      id: `log-${Date.now()}`,
      ipMasked: `114.124.${Math.floor(Math.random() * 200) + 10}.***`,
      city: 'Gombong, Kab. Kebumen',
      device: 'Mobile',
      page: 'Beranda & Profil',
      time: `${timeStr} WIB`,
      source: 'Instagram Humas'
    };
    setVisitorLogs((prev) => [newLog, ...prev.slice(0, 19)]);
  };

  const currentArticle = newsList.find((n) => n.id === selectedArticleId) || null;

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-200 ${
      isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={handleTabChange}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        onOpenAssistant={() => setIsAssistantOpen(true)}
        schoolInfo={schoolInfo}
        onOpenPhpDownload={() => setIsPhpDownloadOpen(true)}
      />

      {/* Idle Timeout Security Notice */}
      {sessionNotice && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{sessionNotice}</span>
          </div>
          <button
            onClick={() => setSessionNotice(null)}
            aria-label="Tutup pemberitahuan sesi"
            className="p-0.5 rounded hover:bg-black/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Screen Content */}
      <main className="flex-1">
        {currentTab === 'home' && (
          <HomeScreen
            onSelectTab={handleTabChange}
            isDarkMode={isDarkMode}
            onOpenAssistant={() => setIsAssistantOpen(true)}
            newsList={newsList}
            schoolInfo={schoolInfo}
            headmaster={headmaster}
            testimonials={testimonials}
            galleryItems={activityGallery}
            onSubmitTestimonial={handleSubmitTestimonial}
            onOpenArticle={handleOpenArticle}
            onGoToAdmin={() => handleTabChange('admin')}
          />
        )}
        {currentTab === 'majors' && (
          <MajorsScreen
            onSelectTab={handleTabChange}
            isDarkMode={isDarkMode}
          />
        )}
        {currentTab === 'ppdb' && (
          <PPDBScreen
            isDarkMode={isDarkMode}
            onSubmitApplicant={handlePPDBSubmitted}
          />
        )}
        {currentTab === 'sia' && (
          <SIAScreen
            isDarkMode={isDarkMode}
          />
        )}
        {currentTab === 'bkk' && (
          <BKKScreen
            isDarkMode={isDarkMode}
            schoolInfo={schoolInfo}
          />
        )}
        {currentTab === 'contact' && (
          <ContactScreen
            isDarkMode={isDarkMode}
            schoolInfo={schoolInfo}
          />
        )}
        {currentTab === 'admin' && (
          <AdminScreen
            newsList={newsList}
            applicants={applicants}
            schoolInfo={schoolInfo}
            headmaster={headmaster}
            testimonials={testimonials}
            galleryItems={activityGallery}
            trafficData={trafficData}
            trafficSources={trafficSources}
            topPages={topPages}
            visitorLogs={visitorLogs}
            adminUser={adminUser}
            adminUsers={adminUsers}
            onUpdateAdminUsers={handleUpdateAdminUsers}
            onLoginSuccess={handleLoginSuccess}
            onLogoutAdmin={handleLogoutAdmin}
            onUpdateNews={handleUpdateNews}
            onUpdateApplicants={handleUpdateApplicants}
            onUpdateSchoolInfo={handleUpdateSchoolInfo}
            onUpdateHeadmaster={handleUpdateHeadmaster}
            onUpdateTestimonials={handleUpdateTestimonials}
            onUpdateGallery={handleUpdateActivityGallery}
            onRefreshTraffic={handleRefreshTraffic}
            onRefreshFromFirestore={refreshAdminFromFirestore}
            onSelectArticle={handleOpenArticle}
            onExitAdmin={() => handleTabChange('home')}
            onNavigateToTab={handleTabChange}
            isDarkMode={isDarkMode}
            onOpenPhpDownload={() => setIsPhpDownloadOpen(true)}
          />
        )}
      </main>

      {/* Footer */}
      <Footer
        onSelectTab={handleTabChange}
        isDarkMode={isDarkMode}
        schoolInfo={schoolInfo}
        onOpenPhpDownload={() => setIsPhpDownloadOpen(true)}
      />

      {/* Article Detail Reader Modal with Related Articles & Live Views */}
      <ArticleDetailModal
        article={currentArticle}
        allNews={newsList}
        isOpen={Boolean(selectedArticleId)}
        onClose={() => setSelectedArticleId(null)}
        onSelectArticle={handleOpenArticle}
        onGoToAdmin={() => {
          setSelectedArticleId(null);
          handleTabChange('admin');
        }}
        isDarkMode={isDarkMode}
      />

      {/* PHP Source Code Downloader Modal */}
      <PhpSourceDownloadModal
        isOpen={isPhpDownloadOpen}
        onClose={() => setIsPhpDownloadOpen(false)}
        isDarkMode={isDarkMode}
        mediaState={{
          schoolInfo,
          headmaster,
          newsList,
          galleryItems: activityGallery,
          testimonials,
          adminUsers,
        }}
      />

      {/* Floating Action Buttons */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        {showBackToTop && (
          <button
            onClick={scrollToTop}
            title="Kembali ke atas"
            className="p-3 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-all hover:scale-110 active:scale-95"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        )}

        <button
          id="floating-ai-assistant-btn"
          onClick={() => setIsAssistantOpen(true)}
          title="Tanya YAGO AI Assistant"
          className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-[#0F4374] via-[#17528a] to-[#EA8B00] text-white shadow-xl hover:shadow-2xl transition-all hover:scale-105 active:scale-95"
        >
          <Sparkles className="w-5 h-5 text-amber-300 animate-spin [animation-duration:8s]" />
          <span className="text-xs font-black tracking-wide hidden sm:inline">Tanya YAGO AI</span>
        </button>
      </div>

      {/* AI Assistant Modal */}
      <YagoAssistantModal
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        onSelectTab={handleTabChange}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}
