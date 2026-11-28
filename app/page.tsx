'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const WHATSAPP_PHONE = '5217261265622';

const theme = {
  bg: '#f5effd',
  card: '#ffffff',
  border: '#ede9fe',
  primary: '#7c3aed',
  primaryDark: '#5b21b6',
  primaryLight: '#f3e8ff',
  accent: '#ec4899',
  accentLight: '#fce7f3',
  greenLight: '#ecfdf5',
  shadow: '0 12px 30px rgba(124, 58, 237, 0.12)',
  shadowLg: '0 16px 36px rgba(31, 27, 36, 0.16)',
  radius: '20px',
  radiusSm: '12px',
};

const catHeaderImg = '/memes/gatito7.png';
const catImagesStep1 = ['/memes/1.png', '/memes/2.png', '/memes/5.png'];
const catImagesStep2 = ['/memes/3.jpg', '/memes/4.png'];

const floatCatSrcs = [
  '/memes/1.png',
  '/memes/2.png',
  '/memes/3.jpg',
  '/memes/4.png',
  '/memes/5.png',
];

const initialAns: Record<number, string> = {};

function formatNaturalTime(hour24: number, minute: number): string {
  const minStr = minute === 0 ? '' : `:${minute.toString().padStart(2, '0')}`;
  if (hour24 === 0) return `12${minStr} de la madrugada`;
  if (hour24 < 12) return `${hour24}${minStr} de la mañana`;
  if (hour24 === 12) return `12${minStr} del día`;
  if (hour24 < 19) return `${hour24 - 12}${minStr} de la tarde`;
  return `${hour24 - 12}${minStr} de la noche`;
}

function formatNaturalDate(date: Date): string {
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];
  const diaSemana = dias[date.getDay()];
  const diaNum = date.getDate();
  const mes = meses[date.getMonth()];
  return `${diaSemana} ${diaNum} de ${mes}`;
}

function isValidIdea(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 3) return false;
  if (/^(dfg|asd|qwerty|test|prueba|gfh|jkl|zxc)+$/i.test(clean)) return false;
  if (/^([a-z]{2,4})\1+$/i.test(clean.replace(/\s+/g, ''))) return false;
  if (/^[bcdfghjklmnpqrstvwxyz]{4,}$/i.test(clean)) return false;
  if (!/\s/.test(clean) && clean.length >= 6) {
    const vowels = (clean.match(/[aeiouáéíóúü]/gi) ?? []).length;
    const ratio = vowels / clean.length;
    if (ratio < 0.28 || ratio > 0.72) return false;
    if (!/[a-z]/.test(clean.slice(1))) return false;
  }
  return true;
}

export default function HomePage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>(initialAns);
  const [note, setNote] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [noAttempts, setNoAttempts] = useState(0);
  const [showNoMsg, setShowNoMsg] = useState(false);
  const [pickError, setPickError] = useState<Record<number, boolean>>({});
  const [showFinale, setShowFinale] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<{ left: string; top: string } | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [showPicker, setShowPicker] = useState<'date' | 'time' | null>(null);
  const [tempDate, setTempDate] = useState<Date>(new Date());
  const [tempHour, setTempHour] = useState<number>(16);
  const [tempMinute, setTempMinute] = useState<number>(0);

  const noButtonRef = useRef<HTMLButtonElement | null>(null);
  const yesButtonRef = useRef<HTMLButtonElement | null>(null);
  const noMsgRef = useRef<HTMLParagraphElement | null>(null);
  const floatCatsContainer = useRef<HTMLDivElement | null>(null);
  const pdfContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showFinale) {
      spawnCats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFinale]);

  function go(_from: number, to: number) {
    setCurrentStep(to);
  }

  function escapeNo() {
    const nextAttempts = Math.min(noAttempts + 1, 5);
    setNoAttempts(nextAttempts);
    setShowNoMsg(true);

    const btnNo = noButtonRef.current;
    const parent = btnNo?.parentElement;
    if (!btnNo || !parent) return;

    const padSide = 12;
    const maxX = Math.max(parent.clientWidth - btnNo.offsetWidth - padSide * 2, 16);
    const maxY = Math.max(parent.clientHeight - btnNo.offsetHeight - 12, 24);
    const left = padSide + Math.random() * maxX;
    const top = 6 + Math.random() * maxY;

    setSelectedPosition({
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`,
    });
  }

  function pickDate() {
    if (!selectedDate || !selectedTime) {
      setPickError((prev) => ({ ...prev, 2: true }));
      return;
    }
    setPickError((prev) => ({ ...prev, 2: false }));
    const fechaNatural = formatNaturalDate(selectedDate);
    setAnswers((prev) => ({ ...prev, 2: `${fechaNatural} a las ${selectedTime}` }));
    setCurrentStep(7);
  }

  function buildWhatsappMessage() {
    const fechaTexto = answers[2] ?? 'ese día';
    const cleanNote = note.trim();
    const extra = isValidIdea(cleanNote) ? `\nMe gustaría: ${cleanNote}` : '';
    return `¡Sí acepto! Nos vemos el ${fechaTexto} ✨💜${extra}`;
  }

  function getWhatsappUrl() {
    const cleanPhone = WHATSAPP_PHONE.replace(/\D/g, '');
    const encodedText = encodeURIComponent(buildWhatsappMessage());
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
  }

  function celebrate() {
    setShowFinale(true);
  }

  async function copyConfirmationText() {
    const mensaje = buildWhatsappMessage();
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      setCopiedMsg(false);
    }
  }

  async function downloadPDF() {
    const element = pdfContentRef.current;
    if (!element || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
      const imgWidth = 148;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      pdf.save('cita-confirmada.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      setDownloadingPdf(false);
    }
  }

  function spawnCats() {
    if (!floatCatsContainer.current) return;
    for (let i = 0; i < 16; i += 1) {
      setTimeout(() => {
        const img = document.createElement('img');
        img.className = 'float-cat';
        img.src = floatCatSrcs[Math.floor(Math.random() * floatCatSrcs.length)];
        img.style.left = `${Math.random() * 88}%`;
        img.style.animationDuration = `${3 + Math.random() * 4}s`;
        if (floatCatsContainer.current) {
          floatCatsContainer.current.appendChild(img);
          setTimeout(() => img.remove(), 8000);
        }
      }, i * 200);
    }
  }

  const noButtonStyles = useMemo(() => {
    if (noAttempts === 0) return {};
    const size = Math.max(14 - noAttempts, 10);
    const padY = Math.max(9 - noAttempts, 5);
    const padX = Math.max(18 - noAttempts * 2, 12);
    return {
      position: 'absolute' as const,
      left: selectedPosition?.left ?? 'auto',
      top: selectedPosition?.top ?? 'auto',
      fontSize: `${size}px`,
      padding: `${padY}px ${padX}px`,
    };
  }, [noAttempts, selectedPosition]);

  const yesButtonStyles = useMemo(() => {
    if (noAttempts === 0) return {};
    const size = Math.min(18 + noAttempts * 2, 28);
    const padY = Math.min(13 + noAttempts * 2, 18);
    const padX = Math.min(28 + noAttempts * 3, 42);
    return {
      fontSize: `${size}px`,
      padding: `${padY}px ${padX}px`,
    };
  }, [noAttempts]);

  return (
    <main
      className="app"
      style={{
        width: '100%',
        maxWidth: 520,
        margin: '0 auto',
        minHeight: '100dvh',
        padding: '20px 12px 240px',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        backgroundColor: theme.bg,
        overflowX: 'clip',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ width: '100%', boxSizing: 'border-box' }}>
        <div className="header" style={{ textAlign: 'center', marginBottom: 18 }}>
          <div
            style={{
              width: 92,
              height: 92,
              margin: '0 auto 12px',
              borderRadius: 22,
              background: 'linear-gradient(135deg, #f3e8ff 0%, #fce7f3 100%)',
              border: '2px solid rgba(124, 58, 237, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 24px rgba(124, 58, 237, 0.14)',
            }}
          >
            <svg
              width="60"
              height="60"
              viewBox="0 0 80 80"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Invitación de cita"
            >
              <rect
                x="12"
                y="24"
                width="56"
                height="38"
                rx="8"
                fill="#ffffff"
                stroke="#7c3aed"
                strokeWidth="3.5"
              />
              <path
                d="M14 27 L40 46 L66 27"
                stroke="#7c3aed"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M40 53 C32 47, 27 42, 27 36.5 C27 32.5, 30.2 29.5, 34 29.5 C36.6 29.5, 38.8 31, 40 33.2 C41.2 31, 43.4 29.5, 46 29.5 C49.8 29.5, 53 32.5, 53 36.5 C53 42, 48 47, 40 53 Z"
                fill="#ec4899"
              />
              <path
                d="M62 14 L63.8 18.2 L68 20 L63.8 21.8 L62 26 L60.2 21.8 L56 20 L60.2 18.2 Z"
                fill="#7c3aed"
              />
            </svg>
          </div>
          <h1
            style={{
              fontSize: 21,
              fontWeight: 900,
              background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              lineHeight: 1.25,
            }}
          >
            ¿Quieres tener una cita conmigo?
          </h1>
        </div>

        <div
          className={`step ${currentStep === 0 ? 'active' : ''}`}
          style={{ display: currentStep === 0 ? 'block' : 'none' }}
          id="s0"
        >
          <div
            className="plea-card"
            style={{
              background: theme.primaryLight,
              border: '2px solid rgba(124,58,237,0.22)',
              borderRadius: theme.radius,
              padding: '14px',
              display: 'flex',
              gap: 12,
              alignItems: 'center',
              marginBottom: 16,
              boxSizing: 'border-box',
            }}
          >
            <span className="plea-emoji" style={{ flexShrink: 0 }}>
              <img
                src="/memes/gatito2.png"
                alt="Emoji gato"
                style={{ width: 54, height: 54, borderRadius: 12, objectFit: 'cover', display: 'block' }}
              />
            </span>
            <div
              className="plea-text"
              style={{ fontSize: 14, fontWeight: 700, color: theme.primaryDark, lineHeight: 1.4 }}
            >
              Antes de responder... ¡responde esto primero! 🥺
            </div>
          </div>
          <button
            type="button"
            className="btn-next"
            style={{
              width: '100%',
              background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
              color: 'white',
              border: 'none',
              borderRadius: theme.radiusSm,
              padding: '15px 18px',
              fontFamily: 'Nunito, sans-serif',
              fontSize: 14,
              fontWeight: 800,
              cursor: 'pointer',
              letterSpacing: 0.4,
              boxShadow: '0 4px 12px rgba(124,58,237,0.3)',
            }}
            onClick={() => go(0, 1)}
          >
            [ ARMAR PLAN → ]
          </button>
        </div>

        <div className="step" style={{ display: currentStep === 1 ? 'block' : 'none' }} id="s1">
          <div
            className="q-card"
            style={{
              background: theme.card,
              borderRadius: theme.radius,
              boxShadow: theme.shadow,
              padding: '16px 14px',
              marginBottom: 16,
              border: `1px solid ${theme.border}`,
              textAlign: 'center',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: 8,
                justifyContent: 'center',
                flexWrap: 'wrap',
                marginBottom: 12,
              }}
            >
              {catImagesStep1.map((src, index) => (
                <img
                  key={index}
                  src={src}
                  alt={`Imagen ${index + 1}`}
                  style={{
                    width: '30%',
                    maxWidth: 84,
                    height: 'auto',
                    borderRadius: 12,
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
              ))}
            </div>
            <div
              className="q-text"
              style={{ fontSize: 18, fontWeight: 800, color: '#1f1b24', lineHeight: 1.35, marginBottom: 14 }}
            >
              ¿Quieres tener una cita conmigo? 🥺💕
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12,
                minHeight: 150,
                position: 'relative',
                padding: '10px',
                borderRadius: theme.radiusSm,
                background: '#faf7ff',
                overflow: 'hidden',
                boxSizing: 'border-box',
              }}
            >
              <button
                ref={yesButtonRef}
                type="button"
                className="btn-next"
                style={{
                  fontSize: 16,
                  padding: '12px 28px',
                  borderRadius: 999,
                  background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                  color: 'white',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 8px 20px rgba(124,58,237,0.28)',
                  transition: 'all 0.2s ease',
                  zIndex: 5,
                  ...yesButtonStyles,
                }}
                onClick={() => {
                  setAnswers((prev) => ({ ...prev, 1: '¡Sí! 💜' }));
                  go(1, 2);
                }}
              >
                Sí 💜
              </button>
              {noAttempts < 5 && (
                <button
                  ref={noButtonRef}
                  type="button"
                  className="btn-next"
                  style={{
                    fontSize: 13,
                    padding: '10px 20px',
                    borderRadius: 999,
                    background: '#e5e7eb',
                    color: '#374151',
                    border: '1px solid #d1d5db',
                    cursor: 'pointer',
                    boxShadow: '0 4px 10px rgba(31,41,55,0.08)',
                    transition: 'all 0.18s ease',
                    position: noAttempts === 0 ? 'relative' : 'absolute',
                    left: noAttempts === 0 ? undefined : selectedPosition?.left,
                    top: noAttempts === 0 ? undefined : selectedPosition?.top,
                    zIndex: 10,
                    ...noButtonStyles,
                  }}
                  onMouseOver={escapeNo}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    escapeNo();
                  }}
                  onClick={escapeNo}
                >
                  No
                </button>
              )}
            </div>
            <p
              ref={noMsgRef}
              id="no-msg"
              style={{
                display: showNoMsg ? 'block' : 'none',
                marginTop: 10,
                fontFamily: 'Fira Code, monospace',
                fontSize: 11,
                color: '#be185d',
                fontWeight: 500,
              }}
            >
              {noAttempts >= 5
                ? '// el "No" ya no es una opción 😼💜'
                : '// esa opción no vale 😼'}
            </p>
          </div>
        </div>

        <div className="step" style={{ display: currentStep === 2 ? 'block' : 'none' }} id="s2">
          <div
            className="q-card"
            style={{
              background: theme.card,
              borderRadius: theme.radius,
              boxShadow: theme.shadow,
              padding: '16px 14px',
              marginBottom: 16,
              border: `1px solid ${theme.border}`,
              textAlign: 'center',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: 8,
                justifyContent: 'center',
                alignItems: 'center',
                flexWrap: 'wrap',
                marginBottom: 12,
              }}
            >
              <img
                src={catImagesStep2[0]}
                alt="Corgi"
                style={{ height: 76, width: 'auto', borderRadius: 12, objectFit: 'cover', display: 'block' }}
              />
              <img
                src={catImagesStep2[1]}
                alt="Gatito emocionado"
                style={{ height: 104, width: 82, borderRadius: 12, objectFit: 'cover', display: 'block' }}
              />
            </div>
            <span
              className="q-tag"
              style={{
                fontFamily: 'Fira Code, monospace',
                fontSize: 10,
                background: theme.primaryLight,
                color: '#4c1d95',
                padding: '3px 8px',
                borderRadius: 100,
                display: 'inline-block',
                marginBottom: 8,
                fontWeight: 600,
              }}
            >
              // tu disponibilidad 🐾
            </span>
            <div
              className="q-text"
              style={{ fontSize: 16, fontWeight: 800, color: '#1f1b24', lineHeight: 1.4, marginTop: 4, marginBottom: 14 }}
            >
              ¿Cuándo estás disponible? 📅
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'stretch' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontFamily: 'Fira Code, monospace', fontSize: 11, color: '#4b5563', textAlign: 'left', fontWeight: 600 }}>
                  Fecha:
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowPicker('date');
                    setTempDate(selectedDate || new Date());
                  }}
                  style={{
                    width: '100%',
                    padding: '14px',
                    background: selectedDate ? `linear-gradient(135deg, ${theme.primaryLight}, #fff)` : theme.bg,
                    border: `2px solid ${selectedDate ? theme.primary : '#d1d5db'}`,
                    borderRadius: theme.radiusSm,
                    fontSize: 14,
                    fontWeight: 700,
                    color: selectedDate ? theme.primaryDark : '#4b5563',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxSizing: 'border-box',
                  }}
                >
                  <span style={{ textTransform: 'capitalize' }}>
                    {selectedDate ? formatNaturalDate(selectedDate) : 'Selecciona una fecha'}
                  </span>
                  <span style={{ fontSize: 18 }}>📅</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontFamily: 'Fira Code, monospace', fontSize: 11, color: '#4b5563', textAlign: 'left', fontWeight: 600 }}>
                  Hora:
                </label>
                <button
                  type="button"
                  onClick={() => setShowPicker('time')}
                  style={{
                    width: '100%',
                    padding: '14px',
                    background: selectedTime ? `linear-gradient(135deg, ${theme.primaryLight}, #fff)` : theme.bg,
                    border: `2px solid ${selectedTime ? theme.primary : '#d1d5db'}`,
                    borderRadius: theme.radiusSm,
                    fontSize: 14,
                    fontWeight: 700,
                    color: selectedTime ? theme.primaryDark : '#4b5563',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxSizing: 'border-box',
                  }}
                >
                  <span>{selectedTime || 'Selecciona una hora'}</span>
                  <span style={{ fontSize: 18 }}>⏰</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label
                  htmlFor="cita-nota"
                  style={{ fontFamily: 'Fira Code, monospace', fontSize: 11, color: '#4b5563', textAlign: 'left', fontWeight: 600 }}
                >
                  ¿Se te antoja algo en especial? (opcional)
                </label>
                <input
                  id="cita-nota"
                  type="text"
                  maxLength={120}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ej. Un café, helado o lo que se te antoje"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    background: '#ffffff',
                    border: '2px solid #d1d5db',
                    borderRadius: theme.radiusSm,
                    fontSize: 16,
                    fontWeight: 600,
                    color: '#1f1b24',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {showPicker === 'date' && (
              <div
                style={{
                  marginTop: 14,
                  background: theme.card,
                  border: `2px solid ${theme.primary}`,
                  borderRadius: theme.radius,
                  padding: 14,
                  boxShadow: theme.shadowLg,
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(tempDate);
                      d.setMonth(d.getMonth() - 1);
                      setTempDate(d);
                    }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: theme.primaryLight,
                      color: theme.primaryDark,
                      border: 'none',
                      fontSize: 16,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    ←
                  </button>
                  <span style={{ fontWeight: 800, fontSize: 14, color: theme.primaryDark, textTransform: 'capitalize' }}>
                    {tempDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(tempDate);
                      d.setMonth(d.getMonth() + 1);
                      setTempDate(d);
                    }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: theme.primaryLight,
                      color: theme.primaryDark,
                      border: 'none',
                      fontSize: 16,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    →
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6 }}>
                  {['D', 'L', 'M', 'X', 'J', 'V', 'S'].map((d) => (
                    <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#4b5563', padding: '4px 0' }}>
                      {d}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, justifyItems: 'center' }}>
                  {(() => {
                    const firstDay = new Date(tempDate.getFullYear(), tempDate.getMonth(), 1).getDay();
                    const daysInMonth = new Date(tempDate.getFullYear(), tempDate.getMonth() + 1, 0).getDate();
                    const cells = [];
                    for (let i = 0; i < firstDay; i++) cells.push(<div key={`empty-${i}`} />);
                    for (let i = 1; i <= daysInMonth; i++) {
                      const date = new Date(tempDate.getFullYear(), tempDate.getMonth(), i);
                      const isSelected =
                        selectedDate &&
                        selectedDate.getDate() === i &&
                        selectedDate.getMonth() === tempDate.getMonth() &&
                        selectedDate.getFullYear() === tempDate.getFullYear();
                      const isPast = date < new Date(new Date().setHours(0, 0, 0, 0));
                      cells.push(
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            if (!isPast) {
                              setSelectedDate(date);
                              setShowPicker(null);
                            }
                          }}
                          disabled={isPast}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            border: 'none',
                            background: isSelected ? theme.primary : isPast ? theme.bg : 'transparent',
                            color: isSelected ? 'white' : isPast ? '#6b7280' : '#1f1b24',
                            fontSize: 12,
                            fontWeight: isSelected ? 800 : 600,
                            cursor: isPast ? 'not-allowed' : 'pointer',
                            opacity: isPast ? 0.45 : 1,
                          }}
                        >
                          {i}
                        </button>
                      );
                    }
                    return cells;
                  })()}
                </div>
                <button
                  type="button"
                  onClick={() => setShowPicker(null)}
                  style={{
                    marginTop: 12,
                    width: '100%',
                    padding: '11px',
                    background: theme.primary,
                    color: 'white',
                    border: 'none',
                    borderRadius: theme.radiusSm,
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Listo ✓
                </button>
              </div>
            )}

            {showPicker === 'time' && (
              <div
                style={{
                  marginTop: 14,
                  background: theme.card,
                  border: `2px solid ${theme.accent}`,
                  borderRadius: theme.radius,
                  padding: '16px 14px',
                  boxShadow: theme.shadowLg,
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <button
                    type="button"
                    onClick={() => setTempHour((h) => (h - 1 + 24) % 24)}
                    style={{
                      width: 42,
                      height: 42,
                      flexShrink: 0,
                      borderRadius: '50%',
                      background: theme.accentLight,
                      color: '#9d174d',
                      border: 'none',
                      fontSize: 20,
                      fontWeight: 800,
                      lineHeight: 1,
                      cursor: 'pointer',
                      appearance: 'none',
                    }}
                  >
                    -
                  </button>
                  <div style={{ fontSize: 18, fontWeight: 900, color: theme.primaryDark, lineHeight: 1.25, textAlign: 'center', flex: 1 }}>
                    {formatNaturalTime(tempHour, tempMinute)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTempHour((h) => (h + 1) % 24)}
                    style={{
                      width: 42,
                      height: 42,
                      flexShrink: 0,
                      borderRadius: '50%',
                      background: theme.accentLight,
                      color: '#9d174d',
                      border: 'none',
                      fontSize: 20,
                      fontWeight: 800,
                      lineHeight: 1,
                      cursor: 'pointer',
                      appearance: 'none',
                    }}
                  >
                    +
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 14 }}>
                  {[0, 15, 30, 45].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTempMinute(m)}
                      style={{
                        padding: '9px 4px',
                        borderRadius: theme.radiusSm,
                        border: `2px solid ${tempMinute === m ? theme.accent : '#d1d5db'}`,
                        background: tempMinute === m ? theme.accentLight : 'transparent',
                        color: tempMinute === m ? '#9d174d' : '#1f1b24',
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      :{m.toString().padStart(2, '0')}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setTempHour(11);
                      setTempMinute(0);
                    }}
                    style={{
                      flex: 1,
                      padding: '11px',
                      background: theme.primaryLight,
                      color: theme.primaryDark,
                      border: 'none',
                      borderRadius: theme.radiusSm,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Día
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTempHour(16);
                      setTempMinute(0);
                    }}
                    style={{
                      flex: 1,
                      padding: '11px',
                      background: theme.primaryLight,
                      color: theme.primaryDark,
                      border: 'none',
                      borderRadius: theme.radiusSm,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Tarde
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTime(formatNaturalTime(tempHour, tempMinute));
                    setShowPicker(null);
                  }}
                  style={{
                    marginTop: 12,
                    width: '100%',
                    padding: '11px',
                    background: theme.accent,
                    color: 'white',
                    border: 'none',
                    borderRadius: theme.radiusSm,
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Listo ✓
                </button>
              </div>
            )}

            <div
              className="err-msg"
              style={{
                display: pickError[2] ? 'block' : 'none',
                fontFamily: 'Fira Code, monospace',
                fontSize: 11,
                color: '#dc2626',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: 6,
                padding: '8px 10px',
                marginTop: 10,
              }}
            >
              elige una fecha y hora para continuar 🗓️
            </div>
            <button
              type="button"
              className="btn-next"
              style={{
                marginTop: 14,
                width: '100%',
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
                color: 'white',
                border: 'none',
                borderRadius: theme.radiusSm,
                padding: '14px 18px',
                fontFamily: 'Nunito, sans-serif',
                fontSize: 13,
                fontWeight: 800,
                cursor: 'pointer',
                letterSpacing: 0.4,
                boxShadow: '0 4px 12px rgba(124,58,237,0.3)',
              }}
              onClick={pickDate}
            >
              [ CONFIRMAR FECHA → ]
            </button>
          </div>
        </div>

        <div className="step" style={{ display: currentStep === 7 ? 'block' : 'none' }} id="s7">
          <div className="summary-header" style={{ textAlign: 'center', marginBottom: 14 }}>
            <span className="big-cat" style={{ display: 'block', marginBottom: 8 }}>
              <img
                src={catHeaderImg}
                alt="Gato grande"
                style={{ display: 'block', margin: '0 auto', width: 108, height: 108, objectFit: 'contain' }}
              />
            </span>
            <h2
              style={{
                fontSize: 20,
                fontWeight: 900,
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Resumen de nuestra cita
            </h2>
          </div>

          <div
            className="summary-table"
            style={{
              background: theme.card,
              borderRadius: theme.radius,
              boxShadow: theme.shadow,
              overflow: 'hidden',
              border: `1px solid ${theme.border}`,
              marginBottom: 12,
              fontSize: 12,
            }}
          >
            <div
              className="summary-row"
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '12px',
                gap: 8,
                borderBottom: isValidIdea(note) ? `1px solid ${theme.border}` : 'none',
              }}
            >
              <span className="s-icon" style={{ fontSize: 16, flexShrink: 0, width: 24, textAlign: 'center' }}>
                📅
              </span>
              <span className="s-label" style={{ fontFamily: 'Fira Code, monospace', fontSize: 10, color: '#4b5563', flexShrink: 0, fontWeight: 600 }}>
                cita://
              </span>
              <span className="s-value" style={{ fontWeight: 700, fontSize: 12, color: '#1f1b24', flex: 1, wordBreak: 'break-word' }}>
                {answers[2] ?? '—'}
              </span>
            </div>
            {isValidIdea(note) && (
              <div className="summary-row" style={{ display: 'flex', alignItems: 'center', padding: '12px', gap: 8, background: theme.bg }}>
                <span className="s-icon" style={{ fontSize: 16, flexShrink: 0, width: 24, textAlign: 'center' }}>
                  💡
                </span>
                <span className="s-label" style={{ fontFamily: 'Fira Code, monospace', fontSize: 10, color: '#4b5563', flexShrink: 0, fontWeight: 600 }}>
                  antojo://
                </span>
                <span className="s-value" style={{ fontWeight: 700, fontSize: 12, color: '#1f1b24', flex: 1, wordBreak: 'break-word' }}>
                  {note.trim()}
                </span>
              </div>
            )}
          </div>

          <div
            className="q-card"
            style={{
              border: `2px solid ${theme.accent}`,
              textAlign: 'center',
              padding: 16,
              borderRadius: theme.radius,
              background: theme.card,
              boxShadow: theme.shadow,
              boxSizing: 'border-box',
            }}
          >
            <span style={{ display: 'block', marginBottom: 8 }}>
              <img
                src="/memes/gatito0.png"
                alt="Pregunta final"
                style={{ display: 'block', margin: '0 auto', width: 76, height: 76, objectFit: 'contain' }}
              />
            </span>
            <div className="q-text" style={{ fontSize: 18, lineHeight: 1.35, fontWeight: 800, color: '#1f1b24' }}>
              Entonces... ¿quieres tener una cita conmigo?
            </div>
            <p
              style={{
                fontSize: 12,
                color: '#6b7280',
                fontWeight: 600,
                marginTop: 8,
                marginBottom: 0,
              }}
            >
              ¿Segura? Todavía puedes decir que no, sin compromiso 😉
            </p>
          </div>

          <button
            type="button"
            className="btn-next btn-confirm"
            style={{
              width: '100%',
              background: `linear-gradient(135deg, ${theme.accent}, #be185d)`,
              color: 'white',
              border: 'none',
              borderRadius: theme.radiusSm,
              padding: '15px 18px',
              fontFamily: 'Nunito, sans-serif',
              fontSize: 13,
              fontWeight: 800,
              cursor: 'pointer',
              letterSpacing: 0.4,
              boxShadow: '0 4px 12px rgba(236,72,153,0.3)',
              marginTop: 12,
              display: showFinale ? 'none' : 'block',
            }}
            onClick={celebrate}
          >
            ✨ [ SÍ, ACEPTO ] ✨
          </button>

          <div
            className="finale"
            id="fmsg"
            style={{
              display: showFinale ? 'block' : 'none',
              textAlign: 'center',
              padding: 16,
              background: theme.greenLight,
              border: '2px solid rgba(16,185,129,0.35)',
              borderRadius: theme.radius,
              marginTop: 12,
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <img src="/memes/gatito0.png" alt="gatito0" style={{ display: 'block', width: 48, height: 48, objectFit: 'contain' }} />
              <img src="/memes/gatito1.png" alt="gatito1" style={{ display: 'block', width: 76, height: 76, objectFit: 'contain' }} />
              <img src="/memes/gatito0.png" alt="gatito0" style={{ display: 'block', width: 48, height: 48, objectFit: 'contain' }} />
            </div>

            <h3 style={{ fontSize: 18, fontWeight: 900, color: '#047857', marginBottom: 6 }}>
              ¡Cita confirmada!
            </h3>
            <p style={{ fontSize: 12, color: '#065f46', fontWeight: 600, lineHeight: 1.45 }}>
              Ya quedó apartada esa fecha; envía el mensaje por WhatsApp o descarga tu PDF.
            </p>
          </div>

          <div style={{ display: showFinale ? 'flex' : 'none', gap: 8, marginTop: 12, flexDirection: 'column' }}>
            <a
              href={getWhatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                width: '100%',
                background: '#16a34a',
                color: 'white',
                textDecoration: 'none',
                borderRadius: theme.radiusSm,
                padding: '13px 16px',
                fontWeight: 800,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                boxSizing: 'border-box',
              }}
            >
              📲 Enviar mensaje por WhatsApp
            </a>
            <button
              type="button"
              onClick={downloadPDF}
              disabled={downloadingPdf}
              style={{
                width: '100%',
                background: theme.primary,
                color: 'white',
                border: 'none',
                borderRadius: theme.radiusSm,
                padding: '13px 16px',
                fontWeight: 800,
                fontSize: 13,
                cursor: downloadingPdf ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                opacity: downloadingPdf ? 0.75 : 1,
              }}
            >
              {downloadingPdf ? '⏳ Generando PDF...' : '📄 Descargar PDF'}
            </button>
            <button
              type="button"
              onClick={copyConfirmationText}
              style={{
                width: '100%',
                background: '#1f1b24',
                color: 'white',
                border: 'none',
                borderRadius: theme.radiusSm,
                padding: '13px 16px',
                fontWeight: 800,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              {copiedMsg ? '✓ Mensaje copiado' : '💬 Copiar para chat'}
            </button>
          </div>

          <div ref={floatCatsContainer} />

          <div
            id="pdf-confirmation"
            ref={pdfContentRef}
            style={{ position: 'absolute', left: '-9999px', top: 0, width: '148mm', background: 'white', fontFamily: 'Nunito, sans-serif' }}
          >
            <div style={{ padding: '20px', textAlign: 'center' }}>
              <img src="/memes/gatito1.png" alt="gatito" style={{ width: 80, height: 'auto', margin: '0 auto 16px' }} />
              <h1 style={{ fontSize: 20, color: '#7c3aed', marginBottom: 4 }}>💜 ¡Cita Confirmada! 💜</h1>
            </div>
            <div style={{ padding: '0 20px 20px' }}>
              <div style={{ border: '2px solid #ede9fe', borderRadius: 12, overflow: 'hidden', marginBottom: 16 }}>
                <div style={{ background: '#f3e8ff', padding: '10px 14px', fontWeight: 800, fontSize: 11, color: '#7c3aed' }}>
                  📋 Resumen de tu cita
                </div>
                <div style={{ padding: '12px 14px', borderBottom: isValidIdea(note) ? '1px solid #e5e7eb' : 'none' }}>
                  <span style={{ fontSize: 10, color: '#4b5563' }}>📅 cita:// </span>
                  <span style={{ fontSize: 11, fontWeight: 700 }}>{answers[2] ?? '—'}</span>
                </div>
                {isValidIdea(note) && (
                  <div style={{ padding: '12px 14px', background: '#f9fafb' }}>
                    <span style={{ fontSize: 10, color: '#4b5563' }}>💡 antojo:// </span>
                    <span style={{ fontSize: 11, fontWeight: 700 }}>{note.trim()}</span>
                  </div>
                )}
              </div>
              <p style={{ fontSize: 9, color: '#4b5563', textAlign: 'center', lineHeight: 1.6 }}>
                ¡Qué emoción! Nos vemos pronto 💜
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}