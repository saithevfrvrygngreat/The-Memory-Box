import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronRight,
  FolderHeart,
  Heart,
  Mail,
  Music,
  Sparkles,
} from 'lucide-react';
import {
  SISTER_NAME,
  WELCOME_MESSAGE,
  WELCOME_SIGN_OFF,
} from '../config/welcome.js';
import { useAuth } from '../context/AuthContext.jsx';

const SWEET_NOTES = [
  'No matter how grown up we get, you will always be my favourite sister and forever best friend.',
  'Thank you for every laugh, every late-night talk, every meal, and every silly memory we share.',
  'Every single photo here is a little reminder of how lucky I am to have you as my Akka.',
  'May your smile always stay this bright — these memories are all yours, forever.',
];

function formatFolderSummary(folder) {
  const photos = folder.totalPhotoCount ?? folder.photoCount ?? 0;
  const videos = folder.totalVideoCount ?? folder.videoCount ?? 0;
  const audios = folder.totalAudioCount ?? folder.audioCount ?? 0;
  const subCount = folder.subfolderCount ?? 0;

  const parts = [];
  if (photos > 0) parts.push(`${photos} ${photos === 1 ? 'photo' : 'photos'}`);
  if (videos > 0) parts.push(`${videos} ${videos === 1 ? 'video' : 'videos'}`);
  if (audios > 0) parts.push(`${audios} ${audios === 1 ? 'song' : 'songs'}`);
  if (subCount > 0) parts.push(`${subCount} ${subCount === 1 ? 'sub-folder' : 'sub-folders'}`);

  if (parts.length > 0) return parts.join(' · ');
  const count = folder.totalCount ?? folder.count ?? 0;
  return `${count} ${count === 1 ? 'memory' : 'memories'}`;
}

export default function HomePage() {
  const {
    folders,
    foldersLoading,
    foldersError,
    retryFolders,
    setActiveRootFolderId,
  } = useAuth();
  const [noteIndex, setNoteIndex] = useState(null);

  useEffect(() => {
    setActiveRootFolderId(null);
  }, [setActiveRootFolderId]);

  const showNextNote = () => {
    setNoteIndex((prev) => (prev === null ? 0 : (prev + 1) % SWEET_NOTES.length));
  };

  return (
    <main className="page-container">
      <motion.section
        className="glass-card welcome-hero"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="welcome-badge">
          <Sparkles size={16} />
          <span>Just For You</span>
        </div>

        <h1 className="welcome-title">
          Dear {SISTER_NAME},
        </h1>

        <p className="welcome-message">{WELCOME_MESSAGE}</p>

        <p className="welcome-signoff">
          <Heart size={16} fill="currentColor" />
          <span>{WELCOME_SIGN_OFF}</span>
        </p>

        <div className="sweet-note-area">
          <button
            type="button"
            className="sweet-note-trigger"
            onClick={showNextNote}
          >
            <Mail size={16} />
            <span>{noteIndex === null ? 'Tap for a Sweet Note' : 'Another Sweet Note'}</span>
          </button>

          <AnimatePresence mode="wait">
            {noteIndex !== null && (
              <motion.div
                key={noteIndex}
                className="sweet-note-bubble"
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.25 }}
              >
                <Heart size={15} fill="currentColor" className="sweet-note-heart" />
                <span>{SWEET_NOTES[noteIndex]}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.section>

      <section className="albums-overview" aria-label="Memory collections">
        <div className="section-heading-row">
          <h2 className="section-heading">Our Memory Albums</h2>
          {foldersLoading && (
            <span className="section-subcount">Loading albums...</span>
          )}
        </div>

        {!foldersLoading && (foldersError || folders.length === 0) ? (
          <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center' }}>
            <p style={{ margin: '0 0 0.9rem' }}>
              {foldersError || 'No memory albums were found on the server yet.'}
            </p>
            <button type="button" className="sweet-note-trigger" onClick={retryFolders}>
              <span>Refresh Albums</span>
            </button>
          </div>
        ) : (
          <div className="album-cards-grid">
          {folders.map((folder, idx) => {
            const isAudioOnly =
              (folder.totalAudioCount ?? 0) > 0 &&
              (folder.totalPhotoCount ?? 0) === 0 &&
              (folder.totalVideoCount ?? 0) === 0;
            return (
              <motion.div
                key={folder.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -5, scale: 1.015 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.35) }}
              >
                <Link
                  to={`/folder/${encodeURIComponent(folder.id)}`}
                  className="glass-card album-shortcut-card"
                >
                  <div className="album-icon-circle">
                    {isAudioOnly ? <Music size={22} /> : <FolderHeart size={22} />}
                  </div>
                  <div className="album-card-info">
                    <h3 className="album-card-name">{folder.name}</h3>
                    <p className="album-card-count">{formatFolderSummary(folder)}</p>
                  </div>
                  <ChevronRight size={18} className="album-card-arrow" aria-hidden="true" />
                </Link>
              </motion.div>
            );
          })}
          </div>
        )}
      </section>
    </main>
  );
}
