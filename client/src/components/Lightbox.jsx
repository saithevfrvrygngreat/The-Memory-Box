import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { api } from '../api/client.js';

export default function Lightbox({
  photos,
  activeIndex,
  onClose,
  onPrev,
  onNext,
}) {
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);
  const [slideshowOn, setSlideshowOn] = useState(false);

  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < photos.length;
  const currentPhoto = isOpen ? photos[activeIndex] : null;

  useEffect(() => {
    if (!isOpen) {
      setSlideshowOn(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !slideshowOn || photos.length <= 1) return undefined;
    if (currentPhoto?.kind === 'video') return undefined;

    const timer = setInterval(() => {
      onNext();
    }, 3500);
    return () => clearInterval(timer);
  }, [isOpen, slideshowOn, photos.length, currentPhoto?.kind, onNext]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        onNext();
      } else if (e.key === 'ArrowLeft') {
        onPrev();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, onNext, onPrev]);

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    const dy = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) onNext();
      else onPrev();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && currentPhoto && (
        <motion.div
          className="lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
        >
          <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
            <span className="lightbox-counter">
              {activeIndex + 1} / {photos.length}
            </span>

            <div className="lightbox-top-actions">
              {photos.length > 1 && currentPhoto.kind !== 'video' && (
                <button
                  type="button"
                  className={`lightbox-slideshow-btn ${
                    slideshowOn ? 'lightbox-slideshow-active' : ''
                  }`}
                  onClick={() => setSlideshowOn((v) => !v)}
                  aria-label={slideshowOn ? 'Pause slideshow' : 'Play slideshow'}
                >
                  {slideshowOn ? <Pause size={15} /> : <Play size={15} />}
                  <span>{slideshowOn ? 'Pause' : 'Slideshow'}</span>
                </button>
              )}

              <button
                type="button"
                className="lightbox-close-btn"
                onClick={onClose}
                aria-label="Close viewer"
              >
                <X size={22} />
              </button>
            </div>
          </div>

          {photos.length > 1 && (
            <button
              type="button"
              className="lightbox-arrow lightbox-arrow-left"
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              aria-label="Previous photo"
            >
              <ChevronLeft size={28} />
            </button>
          )}

          <motion.div
            key={currentPhoto.id}
            className="lightbox-image-frame"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
          >
            {currentPhoto.kind === 'video' ? (
              <video
                src={api.getVideoStreamUrl(currentPhoto.id)}
                controls
                autoPlay
                playsInline
                className="lightbox-video"
              />
            ) : (
              <img
                src={api.getViewUrl(currentPhoto.id)}
                alt={currentPhoto.name}
                className="lightbox-image"
                draggable={false}
              />
            )}
          </motion.div>

          {photos.length > 1 && (
            <button
              type="button"
              className="lightbox-arrow lightbox-arrow-right"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              aria-label="Next photo"
            >
              <ChevronRight size={28} />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
