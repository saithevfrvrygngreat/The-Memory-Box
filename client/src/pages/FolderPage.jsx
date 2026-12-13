import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronRight,
  Disc3,
  Folder,
  FolderOpen,
  Home,
  Images,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Lightbox from '../components/Lightbox.jsx';

const PAGE_SIZE = 40;

function stripExtension(name) {
  return name.replace(/\.[^/.]+$/, '');
}

function formatDirectSummary(folderMeta, total) {
  const photos = folderMeta?.photoCount ?? 0;
  const videos = folderMeta?.videoCount ?? 0;
  const audios = folderMeta?.audioCount ?? 0;
  const subCount = folderMeta?.children?.length ?? 0;

  const parts = [];
  if (photos > 0) parts.push(`${photos} ${photos === 1 ? 'photo' : 'photos'}`);
  if (videos > 0) parts.push(`${videos} ${videos === 1 ? 'video' : 'videos'}`);
  if (audios > 0) parts.push(`${audios} ${audios === 1 ? 'song' : 'songs'}`);

  if (parts.length === 0 && subCount > 0) {
    return `${subCount} ${subCount === 1 ? 'sub-folder' : 'sub-folders'} inside`;
  }
  if (parts.length > 0 && subCount > 0) {
    return `${parts.join(' · ')} directly here · ${subCount} ${subCount === 1 ? 'sub-folder' : 'sub-folders'}`;
  }
  if (parts.length > 0) {
    return `${parts.join(' · ')} in this folder`;
  }
  return `${total} ${total === 1 ? 'item' : 'items'} in this folder`;
}

export default function FolderPage() {
  const { folderId } = useParams();
  const navigate = useNavigate();
  const { folders, setActiveRootFolderId, sessionEpoch } = useAuth();

  const [folderMeta, setFolderMeta] = useState(null);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(null);

  const [activeTrackIndex, setActiveTrackIndex] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const sentinelRef = useRef(null);
  const activeRequestIdRef = useRef(0);
  const audioRef = useRef(null);
  const trackAudioRefs = useRef(new Map());

  const knownFolder = folders.find((f) => f.id === folderId) || null;

  const photoItems = useMemo(
    () => items.filter((item) => item.kind !== 'audio'),
    [items]
  );
  const audioItems = useMemo(
    () => items.filter((item) => item.kind === 'audio'),
    [items]
  );

  // Reset immediately on folder switch or session epoch change
  useEffect(() => {
    setFolderMeta(null);
    setItems([]);
    setTotal(0);
    setHasMore(false);
    setNextOffset(0);
    setActivePhotoIndex(null);
    setActiveTrackIndex(null);
    setIsPlaying(false);
    setError(null);
    trackAudioRefs.current.forEach((el) => {
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
    });
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
  }, [folderId, sessionEpoch]);

  const fetchBatch = useCallback(
    async (offset, isInitial) => {
      if (!folderId) return;
      const reqId = ++activeRequestIdRef.current;

      if (isInitial) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const data = await api.getFolderPhotos(folderId, offset, PAGE_SIZE);
        if (reqId !== activeRequestIdRef.current) return;

        setFolderMeta(data.folder);
        setActiveRootFolderId(data.folder?.breadcrumbs?.[0]?.id || data.folder?.id || null);
        setTotal(data.total);
        setHasMore(Boolean(data.hasMore));
        setNextOffset(data.nextOffset ?? offset + data.items.length);
        setItems((prev) => (isInitial ? data.items : [...prev, ...data.items]));
        setError(null);
      } catch (err) {
        if (reqId !== activeRequestIdRef.current) return;
        setError(err.message || 'Could not load folder contents.');
      } finally {
        if (reqId === activeRequestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [folderId, setActiveRootFolderId]
  );

  useEffect(() => {
    fetchBatch(0, true);
  }, [fetchBatch, sessionEpoch]);

  useEffect(() => {
    if (!hasMore || loading || loadingMore) return undefined;
    const node = sentinelRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          fetchBatch(nextOffset, false);
        }
      },
      { rootMargin: '300px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, nextOffset, fetchBatch]);

  const handleBack = useCallback(() => {
    if (folderMeta?.parentId) {
      navigate(`/folder/${encodeURIComponent(folderMeta.parentId)}`);
    } else {
      navigate('/');
    }
  }, [folderMeta, navigate]);

  const handlePrevPhoto = useCallback(() => {
    setActivePhotoIndex((prev) => {
      if (prev === null || photoItems.length === 0) return null;
      return (prev - 1 + photoItems.length) % photoItems.length;
    });
  }, [photoItems.length]);

  const handleNextPhoto = useCallback(() => {
    setActivePhotoIndex((prev) => {
      if (prev === null || photoItems.length === 0) return null;
      return (prev + 1) % photoItems.length;
    });
  }, [photoItems.length]);

  const pauseOtherAudios = useCallback((exceptElement) => {
    if (audioRef.current && audioRef.current !== exceptElement) {
      audioRef.current.pause();
    }
    trackAudioRefs.current.forEach((el) => {
      if (el && el !== exceptElement) {
        el.pause();
      }
    });
  }, []);

  const playTrack = useCallback(
    (index) => {
      if (index < 0 || index >= audioItems.length) return;
      const cardAudio = trackAudioRefs.current.get(index);
      if (cardAudio) {
        pauseOtherAudios(cardAudio);
        if (activeTrackIndex === index && !cardAudio.paused) {
          cardAudio.pause();
        } else {
          setActiveTrackIndex(index);
          cardAudio.play().catch(() => {});
        }
        return;
      }
      setActiveTrackIndex(index);
    },
    [activeTrackIndex, audioItems.length, pauseOtherAudios]
  );

  const handlePrevTrack = useCallback(() => {
    if (audioItems.length === 0) return;
    const nextIdx =
      activeTrackIndex === null
        ? 0
        : (activeTrackIndex - 1 + audioItems.length) % audioItems.length;
    const cardAudio = trackAudioRefs.current.get(nextIdx);
    if (cardAudio) {
      pauseOtherAudios(cardAudio);
      cardAudio.currentTime = 0;
      cardAudio.play().catch(() => {});
    }
    setActiveTrackIndex(nextIdx);
  }, [activeTrackIndex, audioItems.length, pauseOtherAudios]);

  const handleNextTrack = useCallback(() => {
    if (audioItems.length === 0) return;
    const nextIdx =
      activeTrackIndex === null
        ? 0
        : (activeTrackIndex + 1) % audioItems.length;
    const cardAudio = trackAudioRefs.current.get(nextIdx);
    if (cardAudio) {
      pauseOtherAudios(cardAudio);
      cardAudio.currentTime = 0;
      cardAudio.play().catch(() => {});
    }
    setActiveTrackIndex(nextIdx);
  }, [activeTrackIndex, audioItems.length, pauseOtherAudios]);

  const currentTrack =
    activeTrackIndex !== null && activeTrackIndex < audioItems.length
      ? audioItems[activeTrackIndex]
      : null;

  const displayTitle = folderMeta?.name || knownFolder?.name || 'Memories';
  const breadcrumbs =
    folderMeta?.breadcrumbs ||
    (knownFolder ? [{ id: knownFolder.id, name: knownFolder.name }] : []);
  const subFolders = folderMeta?.children || [];

  const totalPhotos = folderMeta?.photoCount ?? 0;
  const totalVideos = folderMeta?.videoCount ?? 0;
  const totalAudios = folderMeta?.audioCount ?? 0;
  const isAudioOnlyFolder = totalAudios > 0 && totalPhotos === 0 && totalVideos === 0;

  return (
    <main className="page-container">
      {/* Back button + clickable path breadcrumbs */}
      <div className="glass-card folder-nav-bar">
        <button
          type="button"
          className="back-nav-btn"
          onClick={handleBack}
          aria-label={folderMeta?.parentId ? 'Go back to parent folder' : 'Go back to Home'}
        >
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>

        <nav className="breadcrumbs" aria-label="Folder path">
          <Link to="/" className="breadcrumb-link">
            <Home size={14} />
            <span>Home</span>
          </Link>
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.id}>
                <ChevronRight size={15} className="breadcrumb-sep" aria-hidden="true" />
                {isLast ? (
                  <span className="breadcrumb-current" aria-current="page">
                    {crumb.name}
                  </span>
                ) : (
                  <Link
                    to={`/folder/${encodeURIComponent(crumb.id)}`}
                    className="breadcrumb-link"
                  >
                    {crumb.name}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Folder title header */}
      <div className="glass-card folder-header-card">
        <div className="folder-title-wrap">
          <div className="album-icon-circle">
            {isAudioOnlyFolder ? <Music size={22} /> : <Images size={22} />}
          </div>
          <div>
            <h1 className="folder-title">{displayTitle}</h1>
            <p className="folder-count-subtitle">
              {loading ? 'Opening folder...' : formatDirectSummary(folderMeta, total)}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-folder tabs at the top of the folder page */}
      {subFolders.length > 0 && (
        <section className="glass-card subfolder-tabs-card" aria-label="Sub-folders">
          <div className="subfolder-tabs-header">
            <FolderOpen size={16} />
            <span>Sub-folders ({subFolders.length})</span>
          </div>
          <div className="subfolder-tabs-list" role="tablist" aria-label="Sub-folder tabs">
            {subFolders.map((sub) => (
              <Link
                key={sub.id}
                to={`/folder/${encodeURIComponent(sub.id)}`}
                className="subfolder-tab"
                role="tab"
              >
                <Folder size={15} className="subfolder-tab-icon" />
                <span className="subfolder-tab-name">{sub.name}</span>
                <span className="subfolder-tab-count">{sub.totalCount}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {error && (
        <div className="glass-card status-banner status-error" role="alert">
          {error}
        </div>
      )}

      {/* Direct audio files inside this folder */}
      {audioItems.length > 0 && (
        <section className="audio-section" aria-label="Songs playlist">
          <div className="glass-card now-playing-card">
            <div className="now-playing-info">
              <div className={`now-playing-disc ${isPlaying ? 'disc-spinning' : ''}`}>
                <Disc3 size={26} />
              </div>
              <div className="now-playing-text">
                <span className="now-playing-label">
                  {currentTrack ? 'Now Playing' : 'Select a song to play'}
                </span>
                <h2 className="now-playing-title">
                  {currentTrack
                    ? stripExtension(currentTrack.name)
                    : `${audioItems.length} Songs Ready`}
                </h2>
                {currentTrack && (
                  <span className="now-playing-filename">{currentTrack.name}</span>
                )}
              </div>
              <div className="now-playing-buttons">
                <button
                  type="button"
                  className="audio-ctrl-btn"
                  onClick={handlePrevTrack}
                  aria-label="Previous song"
                >
                  <SkipBack size={18} />
                </button>
                <button
                  type="button"
                  className="audio-ctrl-btn audio-ctrl-primary"
                  onClick={() => playTrack(activeTrackIndex ?? 0)}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button
                  type="button"
                  className="audio-ctrl-btn"
                  onClick={handleNextTrack}
                  aria-label="Next song"
                >
                  <SkipForward size={18} />
                </button>
              </div>
            </div>
          </div>

          <div className="audio-tracks-grid">
            {audioItems.map((track, idx) => {
              const active = idx === activeTrackIndex;
              const playingThis = active && isPlaying;
              return (
                <motion.div
                  key={track.id}
                  className={`glass-card audio-track-card ${
                    active ? 'audio-track-active' : ''
                  }`}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -5, scale: 1.015 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min((idx % 9) * 0.03, 0.22),
                  }}
                >
                  <div className="card-shine" aria-hidden="true" />
                  <div className="audio-track-header">
                    <button
                      type="button"
                      className="audio-track-icon"
                      onClick={() => playTrack(idx)}
                      aria-label={
                        playingThis
                          ? `Pause ${track.name}`
                          : `Play ${track.name}`
                      }
                    >
                      {playingThis ? (
                        <Pause size={17} />
                      ) : (
                        <Play size={17} />
                      )}
                    </button>
                    <div className="audio-track-meta">
                      <span className="audio-track-name">
                        {stripExtension(track.name)}
                      </span>
                      <span className="audio-track-filename" title={track.name}>
                        {track.name}
                      </span>
                    </div>
                    {playingThis ? (
                      <div className="audio-eq-bars" aria-label="Playing">
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>
                    ) : (
                      <span className="audio-track-index">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                    )}
                  </div>

                  <div className="audio-player-tray">
                    <audio
                      ref={(el) => {
                        if (el) trackAudioRefs.current.set(idx, el);
                        else trackAudioRefs.current.delete(idx);
                      }}
                      controls
                      preload="none"
                      src={api.getAudioStreamUrl(track.id)}
                      onPlay={(e) => {
                        pauseOtherAudios(e.currentTarget);
                        setActiveTrackIndex(idx);
                        setIsPlaying(true);
                      }}
                      onPause={() => {
                        if (activeTrackIndex === idx) {
                          setIsPlaying(false);
                        }
                      }}
                      onEnded={() => {
                        setIsPlaying(false);
                        handleNextTrack();
                      }}
                      className="native-audio-player"
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* Direct photos & videos inside this folder */}
      {loading && items.length === 0 ? (
        <div className="photo-grid" aria-busy="true">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="photo-card photo-skeleton" />
          ))}
        </div>
      ) : photoItems.length > 0 ? (
        <div className="photo-grid">
          {photoItems.map((item, index) => {
            const isVideo = item.kind === 'video';
            return (
              <motion.div
                key={item.id}
                className={`photo-card ${isVideo ? 'photo-card-video' : ''}`}
                initial={{ opacity: 0, y: 18, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -8, scale: 1.024 }}
                whileTap={{ scale: 0.985 }}
                transition={{
                  duration: 0.32,
                  delay: Math.min((index % 12) * 0.025, 0.24),
                }}
                onClick={() => setActivePhotoIndex(index)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActivePhotoIndex(index);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={
                  isVideo ? `Play video ${item.name}` : `View photo ${item.name}`
                }
              >
                <div className="photo-media-frame">
                  {isVideo ? (
                    <>
                      <video
                        src={`${api.getVideoStreamUrl(item.id)}#t=0.5`}
                        preload="metadata"
                        muted
                        playsInline
                        className="photo-thumb"
                      />
                      <span className="video-type-pill">VIDEO</span>
                      <div className="video-play-badge" aria-hidden="true">
                        <span className="video-play-ring" />
                        <Play size={22} fill="currentColor" />
                      </div>
                    </>
                  ) : (
                    <img
                      src={api.getThumbUrl(item.id)}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="photo-thumb"
                    />
                  )}
                  <div className="card-shine" aria-hidden="true" />
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        !loading &&
        audioItems.length === 0 &&
        subFolders.length > 0 && (
          <div className="glass-card subfolder-only-note">
            Choose a sub-folder tab above to view the memories inside.
          </div>
        )
      )}

      {hasMore && (
        <div ref={sentinelRef} className="load-more-sentinel">
          {loadingMore ? (
            <span className="loading-pill">Loading more memories...</span>
          ) : (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => fetchBatch(nextOffset, false)}
            >
              Load more
            </button>
          )}
        </div>
      )}

      <Lightbox
        photos={photoItems}
        activeIndex={activePhotoIndex}
        onClose={() => setActivePhotoIndex(null)}
        onPrev={handlePrevPhoto}
        onNext={handleNextPhoto}
      />
    </main>
  );
}
