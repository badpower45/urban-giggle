import React, { useState, useRef } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useToast } from './Toast';

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  lang?: string;
  label?: string;
}

export const VoiceDictationButton: React.FC<VoiceDictationButtonProps> = ({
  onTranscript,
  lang = 'ar-EG',
  label = 'إملاء صوتي',
}) => {
  const { showToast } = useToast();
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const toggleListening = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast(
        'متصفحك الحالي لا يدعم الإملاء الصوتي المباشر؛ يوصى باستخدام Chrome أو Edge أو Safari الحديث.',
        'info'
      );
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = lang;
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        showToast('بدأ الاستماع... تحدث الآن لكتابة قرار الجلسة بالعربية.', 'info');
      };

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((res: any) => res[0]?.transcript || '')
          .join(' ')
          .trim();

        if (transcript) {
          onTranscript(transcript);
          showToast('تم تحويل الصوت إلى نص بنجاح!', 'success');
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          showToast('يرجى السماح بصلاحية الميكروفون لاستخدام الإملاء الصوتي.', 'error');
        } else {
          showToast('تعذر التقاط الصوت بوضوح، يرجى المحاولة مرة أخرى.', 'info');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggleListening}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
        isListening
          ? 'bg-rose-600 text-white border-rose-600 animate-pulse shadow-sm'
          : 'bg-slate-100 hover:bg-primary/10 text-primary border-border'
      }`}
      title="تسجيل قرار الجلسة صوتياً داخل القاعة وتحويله لنص"
    >
      {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-rose-600" />}
      <span>{isListening ? 'جاري الاستماع... (انقر للإيقاف)' : label}</span>
    </button>
  );
};
